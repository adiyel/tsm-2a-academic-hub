import Quiz from '@/components/Quiz';

export default async function TopicQuizPage({ params }) {
  // Next.js 15 requires awaiting params
  const resolvedParams = await params;
  const examId = decodeURIComponent(resolvedParams.topic);

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">Mock Assessment</div>
        <h1>Loading Assessment...</h1>
        <p>Choose one answer per item. Your first try counts toward the leaderboard.</p>
      </header>
      <Quiz topic={examId} />
    </>
  );
}
