import Documents from "@/components/Documents";
import React from "react";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

const DashboardHome = async () => {

  await auth.protect();

  return (
    <div className="h-full max-w-7xl mx-auto">
      <h1 className="text-3xl p-5 bg-gray-100 font-extralight font-inter text-amber-600">
        My Documents
      </h1>

      <Documents />
    </div>
  );
};

export default DashboardHome;
