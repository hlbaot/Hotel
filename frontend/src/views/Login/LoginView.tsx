"use client";

import React from "react";
import { Card } from "../../components/Card/Card";
import { LoginBanner } from "./LoginBanner";
import { LoginForm } from "./LoginForm";

interface LoginViewProps {
  onBack?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8 bg-[#FBF7F2]">
      <Card
        className="w-full max-w-[980px] flex flex-col min-[860px]:flex-row min-[860px]:min-h-[600px] overflow-hidden"
        padding="none"
      >
        <LoginBanner />
        <LoginForm onBack={onBack} />
      </Card>
    </div>
  );
};
