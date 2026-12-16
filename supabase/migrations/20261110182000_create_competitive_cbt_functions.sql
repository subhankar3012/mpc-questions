-- ====================================================================
-- MPC Questions: Competitive Module Migration 9/9 (CBT Engine Functions)
-- File: 20261110182000_create_competitive_cbt_functions.sql
-- Description: Trusted server-side RPC functions for CBT testing & scoring
-- Architecture: Complete answer protection + Atomic server-side evaluation
-- Safety: Fixed search_path = public. Zero touch on college tables.
-- ====================================================================

-- 1. Check Paper CBT Eligibility
CREATE OR REPLACE FUNCTION public.check_paper_cbt_eligibility(target_paper_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_paper RECORD;
    v_actual_count INT := 0;
    v_verified_count INT := 0;
    v_unverified_count INT := 0;
    v_missing_options_count INT := 0;
    v_is_eligible BOOLEAN := false;
    v_reasons TEXT[] := '{}';
BEGIN
    SELECT * INTO v_paper
    FROM public.competitive_papers
    WHERE id = target_paper_id;

    IF v_paper IS NULL THEN
        RETURN jsonb_build_object(
            'is_eligible', false,
            'declared_total_questions', 0,
            'actual_questions_count', 0,
            'verified_questions_count', 0,
            'unverified_questions_count', 0,
            'ineligibility_reasons', ARRAY['Question paper record does not exist.']
        );
    END IF;

    -- Check active & publication status
    IF NOT v_paper.is_active OR v_paper.publication_status <> 'published' THEN
        v_reasons := array_append(v_reasons, 'Paper is not currently published and active.');
    END IF;

    -- Actual count of structured questions
    SELECT count(*) INTO v_actual_count
    FROM public.competitive_questions
    WHERE paper_id = target_paper_id;

    -- Verified count (status = 'verified' AND correct_option is non-null/non-empty)
    SELECT count(*) INTO v_verified_count
    FROM public.competitive_questions
    WHERE paper_id = target_paper_id
      AND answer_verification_status = 'verified'
      AND correct_option IS NOT NULL
      AND trim(correct_option) <> '';

    -- Unverified or non-applicable count
    SELECT count(*) INTO v_unverified_count
    FROM public.competitive_questions
    WHERE paper_id = target_paper_id
      AND (
          answer_verification_status <> 'verified'
          OR correct_option IS NULL
          OR trim(correct_option) = ''
      );

    -- Check for questions missing valid options (< 2 options)
    SELECT count(*) INTO v_missing_options_count
    FROM public.competitive_questions q
    WHERE q.paper_id = target_paper_id
      AND (
          SELECT count(*)
          FROM public.competitive_question_options o
          WHERE o.question_id = q.id
            AND trim(o.option_text) <> ''
      ) < 2;

    -- Verify total question count match
    IF v_actual_count = 0 THEN
        v_reasons := array_append(v_reasons, 'No structured questions have been transcribed for this paper yet.');
    ELSIF v_actual_count <> v_paper.total_questions THEN
        v_reasons := array_append(
            v_reasons,
            format('Transcribed questions (%s) do not match declared total questions (%s).', v_actual_count, v_paper.total_questions)
        );
    END IF;

    IF v_unverified_count > 0 THEN
        v_reasons := array_append(
            v_reasons,
            format('%s question(s) have unverified, disputed, or unavailable answer keys.', v_unverified_count)
        );
    END IF;

    IF v_missing_options_count > 0 THEN
        v_reasons := array_append(
            v_reasons,
            format('%s question(s) are missing required multiple choice options.', v_missing_options_count)
        );
    END IF;

    -- Eligible if zero issues and questions match declared count
    IF array_length(v_reasons, 1) IS NULL AND v_actual_count > 0 THEN
        v_is_eligible := true;
    END IF;

    RETURN jsonb_build_object(
        'is_eligible', v_is_eligible,
        'declared_total_questions', v_paper.total_questions,
        'actual_questions_count', v_actual_count,
        'verified_questions_count', v_verified_count,
        'unverified_questions_count', v_unverified_count,
        'ineligibility_reasons', to_jsonb(v_reasons)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_paper_cbt_eligibility(UUID) TO anon, authenticated;

-- 2. Start or Resume CBT Test Attempt
CREATE OR REPLACE FUNCTION public.start_or_resume_cbt_attempt(target_paper_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_paper RECORD;
    v_config RECORD;
    v_eligibility JSONB;
    v_active_attempt RECORD;
    v_attempt_count INT := 0;
    v_attempt_id UUID;
    v_duration INT := 120;
    v_expires_at TIMESTAMPTZ;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to start an online test attempt.';
    END IF;

    -- Validate paper existence
    SELECT * INTO v_paper
    FROM public.competitive_papers
    WHERE id = target_paper_id;

    IF v_paper IS NULL THEN
        RAISE EXCEPTION 'Question paper not found.';
    END IF;

    -- Validate paper eligibility
    v_eligibility := public.check_paper_cbt_eligibility(target_paper_id);
    IF NOT (v_eligibility->>'is_eligible')::boolean THEN
        RAISE EXCEPTION 'Online test is currently unavailable because this paper''s complete verified question set is not ready.';
    END IF;

    -- Fetch or create test config
    SELECT * INTO v_config
    FROM public.competitive_test_configs
    WHERE paper_id = target_paper_id;

    IF v_config IS NULL THEN
        INSERT INTO public.competitive_test_configs (
            paper_id,
            duration_minutes,
            total_questions,
            total_marks,
            marks_per_question,
            negative_marks_per_question
        ) VALUES (
            target_paper_id,
            COALESCE(v_paper.duration_minutes, 120),
            v_paper.total_questions,
            v_paper.max_marks,
            ROUND((v_paper.max_marks::numeric / v_paper.total_questions::numeric), 2),
            ROUND((v_paper.max_marks::numeric / v_paper.total_questions::numeric) * 0.25, 2)
        ) RETURNING * INTO v_config;
    END IF;

    IF NOT v_config.is_enabled OR NOT v_config.is_active THEN
        RAISE EXCEPTION 'Online CBT mode is currently disabled for this paper by administrator.';
    END IF;

    v_duration := v_config.duration_minutes;

    -- Check for an active in-progress attempt for this user
    SELECT * INTO v_active_attempt
    FROM public.competitive_test_attempts
    WHERE paper_id = target_paper_id
      AND user_id = v_user_id
      AND status = 'in_progress'
    ORDER BY started_at DESC
    LIMIT 1;

    IF v_active_attempt IS NOT NULL THEN
        -- If still within valid time window, resume it
        IF now() <= v_active_attempt.expires_at THEN
            RETURN jsonb_build_object(
                'attempt_id', v_active_attempt.id,
                'paper_id', target_paper_id,
                'attempt_number', v_active_attempt.attempt_number,
                'status', v_active_attempt.status,
                'started_at', v_active_attempt.started_at,
                'expires_at', v_active_attempt.expires_at,
                'duration_minutes', v_duration,
                'total_questions', v_config.total_questions,
                'total_marks', v_config.total_marks,
                'marks_per_question', v_config.marks_per_question,
                'negative_marks_per_question', v_config.negative_marks_per_question,
                'allow_question_navigation', v_config.allow_question_navigation,
                'allow_mark_for_review', v_config.allow_mark_for_review
            );
        ELSE
            -- Attempt expired, mark it expired cleanly
            UPDATE public.competitive_test_attempts
            SET status = 'expired', updated_at = now()
            WHERE id = v_active_attempt.id;
        END IF;
    END IF;

    -- Check maximum attempt limit if set
    SELECT count(*) INTO v_attempt_count
    FROM public.competitive_test_attempts
    WHERE paper_id = target_paper_id
      AND user_id = v_user_id;

    IF v_config.max_attempts_per_user IS NOT NULL AND v_attempt_count >= v_config.max_attempts_per_user THEN
        RAISE EXCEPTION 'You have reached the maximum permitted attempts (% attempts) for this test.', v_config.max_attempts_per_user;
    END IF;

    -- Create new test attempt
    v_expires_at := now() + (v_duration || ' minutes')::interval;

    INSERT INTO public.competitive_test_attempts (
        test_config_id,
        paper_id,
        user_id,
        attempt_number,
        status,
        started_at,
        expires_at,
        total_questions,
        maximum_score
    ) VALUES (
        v_config.id,
        target_paper_id,
        v_user_id,
        v_attempt_count + 1,
        'in_progress',
        now(),
        v_expires_at,
        v_config.total_questions,
        v_config.total_marks
    ) RETURNING id INTO v_attempt_id;

    RETURN jsonb_build_object(
        'attempt_id', v_attempt_id,
        'paper_id', target_paper_id,
        'attempt_number', v_attempt_count + 1,
        'status', 'in_progress',
        'started_at', now(),
        'expires_at', v_expires_at,
        'duration_minutes', v_duration,
        'total_questions', v_config.total_questions,
        'total_marks', v_config.total_marks,
        'marks_per_question', v_config.marks_per_question,
        'negative_marks_per_question', v_config.negative_marks_per_question,
        'allow_question_navigation', v_config.allow_question_navigation,
        'allow_mark_for_review', v_config.allow_mark_for_review
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_or_resume_cbt_attempt(UUID) TO authenticated;

-- 3. Get CBT Test Questions (STRICT ZERO ANSWER LEAKAGE)
-- Returns ONLY question stem, options, and metadata. Excludes correct_option and explanations.
CREATE OR REPLACE FUNCTION public.get_cbt_test_questions(target_attempt_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_attempt RECORD;
    v_questions JSONB;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT * INTO v_attempt
    FROM public.competitive_test_attempts
    WHERE id = target_attempt_id;

    IF v_attempt IS NULL THEN
        RAISE EXCEPTION 'Test session not found.';
    END IF;

    -- Security: Validate attempt ownership
    IF v_attempt.user_id <> v_user_id AND NOT public.is_admin(v_user_id) THEN
        RAISE EXCEPTION 'Access denied to this test session.';
    END IF;

    -- If attempt is already submitted, candidate should use get_cbt_attempt_review
    IF v_attempt.status = 'submitted' THEN
        RAISE EXCEPTION 'This test has already been submitted. Use the results review interface.';
    END IF;

    -- Build question set without correct_option or explanations
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', q.id,
            'question_number', q.question_number,
            'subject', q.subject,
            'topic', q.topic,
            'language', q.language,
            'question_text', q.question_text,
            'diagram_r2_key', q.diagram_r2_key,
            'options', (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'key', o.option_key,
                        'text', o.option_text
                    ) ORDER BY o.option_key
                )
                FROM public.competitive_question_options o
                WHERE o.question_id = q.id
            )
        ) ORDER BY q.question_number
    ) INTO v_questions
    FROM public.competitive_questions q
    WHERE q.paper_id = v_attempt.paper_id;

    RETURN COALESCE(v_questions, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_cbt_test_questions(UUID) TO authenticated;

-- 4. Submit CBT Test Attempt & Atomic Scoring
CREATE OR REPLACE FUNCTION public.submit_cbt_test_attempt(
    target_attempt_id UUID,
    candidate_responses JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_attempt RECORD;
    v_config RECORD;
    v_paper RECORD;
    v_item JSONB;
    v_q_id UUID;
    v_selected_key VARCHAR(10);
    v_is_review BOOLEAN;
    v_q_record RECORD;
    v_correct_count INT := 0;
    v_incorrect_count INT := 0;
    v_unanswered_count INT := 0;
    v_marks_awarded NUMERIC(5, 2);
    v_is_correct BOOLEAN;
    v_score NUMERIC(6, 2) := 0.00;
    v_time_taken INT;
    v_total_questions INT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT * INTO v_attempt
    FROM public.competitive_test_attempts
    WHERE id = target_attempt_id;

    IF v_attempt IS NULL THEN
        RAISE EXCEPTION 'Test session not found.';
    END IF;

    -- Security: Validate attempt ownership
    IF v_attempt.user_id <> v_user_id AND NOT public.is_admin(v_user_id) THEN
        RAISE EXCEPTION 'Access denied to this test session.';
    END IF;

    -- Security: Reject duplicate submission
    IF v_attempt.status = 'submitted' THEN
        RAISE EXCEPTION 'Test has already been submitted and scored.';
    END IF;

    -- Fetch config
    SELECT * INTO v_config
    FROM public.competitive_test_configs
    WHERE id = v_attempt.test_config_id;

    v_total_questions := v_config.total_questions;

    -- Process candidate responses
    FOR v_item IN SELECT * FROM jsonb_array_elements(candidate_responses)
    LOOP
        v_q_id := (v_item->>'question_id')::uuid;
        v_selected_key := NULLIF(trim(v_item->>'selected_option_key'), '');
        v_is_review := COALESCE((v_item->>'is_marked_for_review')::boolean, false);

        -- Fetch official answer strictly on server
        SELECT id, correct_option INTO v_q_record
        FROM public.competitive_questions
        WHERE id = v_q_id AND paper_id = v_attempt.paper_id;

        IF v_q_record IS NOT NULL THEN
            IF v_selected_key IS NOT NULL THEN
                IF upper(v_selected_key) = upper(trim(v_q_record.correct_option)) THEN
                    v_is_correct := true;
                    v_marks_awarded := v_config.marks_per_question;
                    v_correct_count := v_correct_count + 1;
                ELSE
                    v_is_correct := false;
                    v_marks_awarded := -v_config.negative_marks_per_question;
                    v_incorrect_count := v_incorrect_count + 1;
                END IF;
            ELSE
                v_is_correct := NULL;
                v_marks_awarded := 0.00;
            END IF;

            -- Upsert into competitive_test_responses
            INSERT INTO public.competitive_test_responses (
                attempt_id,
                question_id,
                selected_option_key,
                is_marked_for_review,
                is_correct,
                marks_awarded,
                answered_at
            ) VALUES (
                target_attempt_id,
                v_q_id,
                v_selected_key,
                v_is_review,
                v_is_correct,
                v_marks_awarded,
                now()
            ) ON CONFLICT (attempt_id, question_id) DO UPDATE
                SET selected_option_key = EXCLUDED.selected_option_key,
                    is_marked_for_review = EXCLUDED.is_marked_for_review,
                    is_correct = EXCLUDED.is_correct,
                    marks_awarded = EXCLUDED.marks_awarded,
                    answered_at = now();
        END IF;
    END LOOP;

    -- Unanswered questions = total - (correct + incorrect)
    v_unanswered_count := GREATEST(0, v_total_questions - (v_correct_count + v_incorrect_count));
    v_score := (v_correct_count * v_config.marks_per_question) - (v_incorrect_count * v_config.negative_marks_per_question);
    v_time_taken := GREATEST(1, ROUND(EXTRACT(EPOCH FROM (now() - v_attempt.started_at))));

    -- Atomic status update to submitted
    UPDATE public.competitive_test_attempts
    SET status = 'submitted',
        submitted_at = now(),
        attempted_questions = v_correct_count + v_incorrect_count,
        correct_answers = v_correct_count,
        incorrect_answers = v_incorrect_count,
        unanswered_questions = v_unanswered_count,
        score = v_score,
        time_taken_seconds = v_time_taken,
        updated_at = now()
    WHERE id = target_attempt_id;

    RETURN jsonb_build_object(
        'attempt_id', target_attempt_id,
        'paper_id', v_attempt.paper_id,
        'status', 'submitted',
        'submitted_at', now(),
        'score', v_score,
        'maximum_score', v_attempt.maximum_score,
        'total_questions', v_total_questions,
        'attempted_questions', v_correct_count + v_incorrect_count,
        'correct_answers', v_correct_count,
        'incorrect_answers', v_incorrect_count,
        'unanswered_questions', v_unanswered_count,
        'accuracy_percentage', CASE 
            WHEN (v_correct_count + v_incorrect_count) > 0 
            THEN ROUND((v_correct_count::numeric / (v_correct_count + v_incorrect_count)::numeric) * 100, 1)
            ELSE 0.0 
        END,
        'time_taken_seconds', v_time_taken
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_cbt_test_attempt(UUID, JSONB) TO authenticated;

-- 5. Get CBT Attempt Review (Post-Submission Review Only)
CREATE OR REPLACE FUNCTION public.get_cbt_attempt_review(target_attempt_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_attempt RECORD;
    v_review JSONB;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT * INTO v_attempt
    FROM public.competitive_test_attempts
    WHERE id = target_attempt_id;

    IF v_attempt IS NULL THEN
        RAISE EXCEPTION 'Test session not found.';
    END IF;

    -- Security: Validate attempt ownership
    IF v_attempt.user_id <> v_user_id AND NOT public.is_admin(v_user_id) THEN
        RAISE EXCEPTION 'Access denied to this test session.';
    END IF;

    -- Security: Only permit review after final submission
    IF v_attempt.status <> 'submitted' THEN
        RAISE EXCEPTION 'Review is only accessible after test submission.';
    END IF;

    SELECT jsonb_agg(
        jsonb_build_object(
            'question_id', q.id,
            'question_number', q.question_number,
            'subject', q.subject,
            'topic', q.topic,
            'question_text', q.question_text,
            'diagram_r2_key', q.diagram_r2_key,
            'selected_option_key', r.selected_option_key,
            'correct_option_key', q.correct_option,
            'is_correct', r.is_correct,
            'marks_awarded', r.marks_awarded,
            'official_explanation', q.official_explanation,
            'options', (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'key', o.option_key,
                        'text', o.option_text
                    ) ORDER BY o.option_key
                )
                FROM public.competitive_question_options o
                WHERE o.question_id = q.id
            )
        ) ORDER BY q.question_number
    ) INTO v_review
    FROM public.competitive_questions q
    LEFT JOIN public.competitive_test_responses r
        ON r.question_id = q.id AND r.attempt_id = target_attempt_id
    WHERE q.paper_id = v_attempt.paper_id;

    RETURN jsonb_build_object(
        'attempt', to_jsonb(v_attempt),
        'questions_review', COALESCE(v_review, '[]'::jsonb)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_cbt_attempt_review(UUID) TO authenticated;
