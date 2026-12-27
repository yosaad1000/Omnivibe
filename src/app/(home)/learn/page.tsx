import type { Metadata } from "next";

import { LearnCourseApp } from "@/modules/learn-course";

export const metadata: Metadata = {
  title: "Omnivibe Learn — First website course",
  description:
    "A local, adaptive beginner course for HTML, CSS, JavaScript, and checking AI output. Progress stays in the browser.",
};

const Page = () => {
  return <LearnCourseApp />;
};

export default Page;
