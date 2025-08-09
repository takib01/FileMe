import { useEffect, useState } from "react";
import AuthCard from "@/components/auth/AuthCard";
import Dashboard from "@/pages/Dashboard";
import { db } from "@/utils/db";

const Index = () => {
  const [email, setEmail] = useState<string | null>(db.getCurrentUserEmail());

  useEffect(() => {
    setEmail(db.getCurrentUserEmail());
  }, []);

  if (!email) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/40 flex items-center">
        <main className="container w-full">
          <section className="max-w-2xl mx-auto text-center mb-10">
            <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-primary/60 text-transparent bg-clip-text">FileMe</h1>
          </section>
          <div className="max-w-md mx-auto">
            <AuthCard onAuthed={() => setEmail(db.getCurrentUserEmail())} />
          </div>
        </main>
      </div>
    );
  }

  return <Dashboard />;
};

export default Index;
