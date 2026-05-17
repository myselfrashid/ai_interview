import type { InterviewQuestion } from "../types/interview.types";

export const MOCK_INTERVIEW_QUESTIONS: readonly InterviewQuestion[] = [
  {
    questionId: "q1-intro-experience",
    questionNumber: 1,
    questionText:
      "To start, could you introduce yourself and walk me through your experience with React and Next.js? Please mention projects where you owned significant frontend work.",
  },
  {
    questionId: "q2-routing-rendering",
    questionNumber: 2,
    questionText:
      "How do you decide between App Router layouts, Server Components, and Client Components in Next.js? Describe a routing or rendering choice you made and why.",
  },
  {
    questionId: "q3-performance",
    questionNumber: 3,
    questionText:
      "Tell me about a time you improved performance in a React or Next.js application. What did you measure, what changes did you make, and what was the outcome?",
  },
  {
    questionId: "q4-state-management",
    questionNumber: 4,
    questionText:
      "What is your approach to state management in modern React apps? When would you use local state, context, URL state, or a library like Zustand or Redux?",
  },
  {
    questionId: "q5-forms-api-errors",
    questionNumber: 5,
    questionText:
      "How do you handle forms, validation, and API error states on the frontend? Walk me through patterns you use for user-friendly error handling.",
  },
  {
    questionId: "q6-debugging",
    questionNumber: 6,
    questionText:
      "Describe a difficult frontend bug you debugged. How did you reproduce it, narrow it down, and verify the fix?",
  },
  {
    questionId: "q7-webrtc-unfamiliar-tech",
    questionNumber: 7,
    questionText:
      "This role may involve browser APIs such as WebRTC, microphone access, or other unfamiliar technology. How do you ramp up quickly and ship safely when working with APIs you have not used before?",
  },
] as const;

export function getMockQuestionById(questionId: string): InterviewQuestion | undefined {
  return MOCK_INTERVIEW_QUESTIONS.find((q) => q.questionId === questionId);
}

export function getMockQuestionByIndex(index: number): InterviewQuestion | undefined {
  return MOCK_INTERVIEW_QUESTIONS[index];
}
