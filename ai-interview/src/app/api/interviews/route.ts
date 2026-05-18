export async function POST(request: Request) {
  const formData = await request.formData();
  const jobDescription = formData.get("job_description");
  const resume = formData.get("resume");
  const name = formData.get("name");

  if (
    typeof jobDescription !== "string" ||
    !jobDescription.trim() ||
    !(resume instanceof File) ||
    typeof name !== "string" ||
    !name.trim()
  ) {
    return Response.json(
      { message: "job_description, resume, and name are required." },
      { status: 400 },
    );
  }

  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });

  return Response.json({
    session_id: crypto.randomUUID(),
  });
}
