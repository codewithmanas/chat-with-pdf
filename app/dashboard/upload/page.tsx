import FileUploader from "@/components/FileUploader";
import React from "react";
import { auth } from "@clerk/nextjs/server";

const UploadPage = async () => {
    await auth.protect();
  return (
    <div>
      <FileUploader />
    </div>
  );
};

export default UploadPage;
