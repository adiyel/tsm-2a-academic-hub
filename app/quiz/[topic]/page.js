import Quiz from '@/components/Quiz';

export default async function TopicQuizPage({ params }) {
  const resolvedParams = await params;
  const examId = decodeURIComponent(resolvedParams.topic);

  return (
    <>
      {/* Remove the header here because the Quiz component will render it */}
      <Quiz topic={examId} />
    </>
  );
}
