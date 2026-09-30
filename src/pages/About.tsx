import { ButtonLink } from "@/components/Button";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function About() {
  usePageMeta("About MPC Questions", "MPC Questions is a student-focused repository for previous-year question papers.");

  return (
    <Page>
      <Container className="max-w-2xl py-8 sm:py-12">
        {/* 20. Heading & Introduction */}
        <header className="mb-8 border-b border-line pb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">About MPC Questions</h1>
          <p className="mt-3 text-base text-ink-soft leading-relaxed">
            MPC Questions is a student-focused repository for previous-year question papers.
          </p>
        </header>

        {/* Short, structured explanations */}
        <div className="space-y-8 text-sm text-ink-soft leading-relaxed">
          {/* Why it exists */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-2">Why it exists</h2>
            <p>
              Students often struggle to find previous-year examination papers, relying on scattered WhatsApp messages,
              Google Drive links, or outdated photocopies during exam week. MPC Questions was created to bring every
              available paper into a single, clean, searchable repository that any student can access in seconds.
            </p>
          </section>

          {/* How students can upload papers */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-2">How students can upload papers</h2>
            <p>
              If a paper is missing from our collection, any student can upload it using our upload form. You only need
              to select your college, course, semester, subject, and attach a clear scan or photograph (PDF, JPG, or PNG).
            </p>
          </section>

          {/* How papers are organized */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-2">How papers are organized</h2>
            <p>
              Papers are catalogued hierarchically by College, Course, Semester, Subject, Year, and Exam Type (such as
              End Semester, Mid Semester, or Back Examination). This structured approach allows students to filter
              directly to what they need without sifting through unrelated materials.
            </p>
          </section>

          {/* How moderation works */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-2">How moderation works</h2>
            <p>
              Every uploaded document undergoes verification before becoming publicly visible in the Question Bank. Our
              student reviewers check the image legibility, subject alignment, semester code, and exam year to ensure
              the repository remains accurate and trustworthy.
            </p>
          </section>

          {/* Simple CTA */}
          <div className="pt-6 border-t border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ink">Have question papers to share?</p>
              <p className="text-xs text-muted">Contribute to the student community.</p>
            </div>
            <div className="flex gap-2.5">
              <ButtonLink to="/upload" variant="primary" size="sm">
                Upload Paper
              </ButtonLink>
              <ButtonLink to="/questions" variant="secondary" size="sm">
                Question Bank
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </Page>
  );
}
