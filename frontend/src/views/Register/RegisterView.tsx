"use client";

import React from "react";
import { Card } from "../../components/Card/Card";
import { RegisterBanner } from "./RegisterBanner";
import { RegisterForm } from "./RegisterForm";

interface RegisterViewProps {
  onBack?: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8 bg-[#FBF7F2]">
      <Card
        className="w-full max-w-[1040px] flex flex-col min-[860px]:flex-row min-[860px]:min-h-[640px] overflow-hidden"
        padding="none"
      >
        <RegisterBanner />
        <RegisterForm onBack={onBack} />
      </Card>
    </div>
  );
};
