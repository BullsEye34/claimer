import { NextResponse } from "next/server";
import fs from "fs";

// /.dockerenv exists inside Docker containers
const isDocker = fs.existsSync("/.dockerenv");

export async function GET() {
  return NextResponse.json({ isDocker });
}
