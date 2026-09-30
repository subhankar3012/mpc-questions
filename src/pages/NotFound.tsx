import { ButtonLink } from "@/components/Button";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function NotFound() {
  usePageMeta("Page not found");
  return (
    <Page>
      <Container className="max-w-md py-20 text-center">
        <p className="font-display text-7xl font-extrabold text-line-strong">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold">This page doesn't exist.</h1>
        <p className="mt-2 text-ink-soft">But the question paper you need might.</p>
        <div className="mt-6 flex justify-center gap-3">
          <ButtonLink to="/">Go home</ButtonLink>
          <ButtonLink to="/questions" variant="secondary">
            Question Bank
          </ButtonLink>
        </div>
      </Container>
    </Page>
  );
}
