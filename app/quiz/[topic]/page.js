import Quiz from '@/components/Quiz';
import Link from 'next/link';

export default async function TopicQuizPage({ params }) {
  const resolvedParams = await params;
  const examId = decodeURIComponent(resolvedParams.topic);

  if (!examId || examId === 'undefined') {
    return (
      <section className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2 style={{ color: 'var(--navy)' }}>Exam not found</h2>
        <p className="note">The link you clicked is missing an ID. Please go back and try again.</p>
        <Link href="/quiz" className="btn btn-primary" style={{ marginTop: 20 }}>Back to Assessments</Link>
      </section>
    );
  }

  return (
    <>
      <Quiz topic={examId} />
    </>
  );
}
