import TeacherDashboardPage from "@/components/TeacherDashboardPage";

type TeacherRouteProps = {
  searchParams: Promise<{
    room?: string;
    name?: string;
    title?: string;
  }>;
};

export default async function TeacherRoute({ searchParams }: TeacherRouteProps) {
  const params = await searchParams;

  return (
    <TeacherDashboardPage
      roomName={params.room?.trim() ?? ""}
      displayName={params.name?.trim() ?? ""}
      classTitle={params.title?.trim() || "Smart Classroom"}
    />
  );
}
