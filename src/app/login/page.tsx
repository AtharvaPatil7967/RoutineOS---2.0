import { connection } from "next/server";
import { isolatedDemo } from "@/lib/demo";
import Access from "@/components/ui/Access";
export default async function Login() {
  await connection();
  return <Access demo={isolatedDemo()} />;
}
