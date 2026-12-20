import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { OnboardingLayout } from "../components/OnboardingLayout";
import { ProfilePrimaryForm } from "../components/ProfilePrimaryForm";
import { EducationSection } from "../components/EducationSection";
import { IdentityForm } from "../components/IdentityForm";
import CompletionTracker from "../components/CompletionTracker";
import DocumentUploadCard from "../components/DocumentUploadCard";
import { AddressForm } from "../components/AddressForm";
import { ContactForm } from "../components/ContactForm";
import { ExperienceSection } from "../components/ExperienceSection";
import { RelationsForm } from "../components/RelationsForm";
import DocumentListTable from "../components/DocumentListTable";
import AssetsProxySection from "../components/AssetsProxySection";

import type { DocumentItem } from "../api/onboardingApi";

export const OnboardingPage: React.FC = () => {
  const [activeStep, setActiveStep] = useState<string>("primary");

  const [replaceDocument, setReplaceDocument] = useState<DocumentItem | null>(
    null,
  );

  const queryClient = useQueryClient();

  const handleCompletionRecompute = () => {
    queryClient.invalidateQueries({
      queryKey: ["onboarding-completion"],
    });
  };

  return (
    <OnboardingLayout activeStep={activeStep} onSelectStep={setActiveStep}>
      {/*
        Only one step is rendered at a time, so one wrapper whose id follows
        activeStep is enough. OnboardingLayout smooth-scrolls to this element
        (id = "onboarding-section-<step>") when a sidebar step is clicked.
      */}
      <section id={`onboarding-section-${activeStep}`} className="scroll-mt-20">
        {activeStep === "primary" && (
          <ProfilePrimaryForm
            onSuccess={() => {
              handleCompletionRecompute();
              setActiveStep("contact");
            }}
          />
        )}
        {activeStep === "contact" && (
          <ContactForm
            onSuccess={() => {
              handleCompletionRecompute();
              setActiveStep("education");
            }}
          />
        )}
        {activeStep === "education" && (
          <EducationSection onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "experience" && (
          <ExperienceSection onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "relations" && (
          <RelationsForm onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "identity" && (
          <IdentityForm onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "address" && (
          <AddressForm onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "documents" && (
          <>
            <DocumentUploadCard
              key={replaceDocument?.id ?? "new-document"}
              replaceDocument={replaceDocument}
              onReuploadComplete={() => {
                setReplaceDocument(null);
                handleCompletionRecompute();
              }}
              onCancelReupload={() => setReplaceDocument(null)}
              onUploadSuccess={handleCompletionRecompute}
            />

            <DocumentListTable />
          </>
        )}
        {activeStep === "assets" && (
          <AssetsProxySection onSuccess={handleCompletionRecompute} />
        )}
        {activeStep === "completion" && <CompletionTracker />}
        {![
          "primary",
          "contact",
          "education",
          "experience",
          "relations",
          "identity",
          "address",
          "documents",
          "assets",
          "completion",
        ].includes(activeStep) && <p className="text-gray-500">{activeStep}</p>}
      </section>
    </OnboardingLayout>
  );
};
