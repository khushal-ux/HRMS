import React, { useState } from "react";
import { updateContact } from "../api/onboardingApi";


export const ContactForm: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await updateContact({ email, phone });
      // toast.success("Contact details saved!");
      onSuccess();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <h2 className="text-xl font-semibold">Contact information</h2>
      <label className="block">
        Email
        <input
          className="mt-1 block w-full rounded border p-2"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="block">
        Phone
        <input
          className="mt-1 block w-full rounded border p-2"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
      </label>
      <button
        className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-60"
        type="submit"
        disabled={isSubmitting}
      >
        {isSubmitting ? "Saving..." : "Continue"}
      </button>
    </form>
  );
};