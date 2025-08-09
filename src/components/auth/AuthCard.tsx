import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { db } from "@/utils/db";
import {
  generateUserKeyPair,
  exportPublicKeyJwk,
  exportPrivateKeyJwk,
  encryptPrivateKeyWithPassword,
  decryptPrivateKeyWithPassword,
} from "@/utils/crypto";

interface AuthCardProps {
  onAuthed?: () => void;
}

const AuthCard = ({ onAuthed }: AuthCardProps) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setPassword("");
  };

  const handleRegister = async () => {
    if (!email || !password) return toast({ title: "Missing fields", description: "Enter email and password." });
    if (db.getUser(email)) return toast({ title: "User exists", description: "Try logging in.", variant: "destructive" });

    try {
      setLoading(true);
      const pair = await generateUserKeyPair();
      const publicKeyJwk = await exportPublicKeyJwk(pair.publicKey);
      const privateKeyJwk = await exportPrivateKeyJwk(pair.privateKey);
      const { encryptedB64, saltB64, ivB64, iterations } = await encryptPrivateKeyWithPassword(
        privateKeyJwk,
        password
      );

      const user = {
        email,
        publicKeyJwk,
        encryptedPrivateKeyB64: encryptedB64,
        saltB64,
        ivB64,
        kdfIterations: iterations,
        createdAt: new Date().toISOString(),
      };
      db.saveUser(user);
      db.setCurrentUserEmail(email);
      toast({ title: "Welcome!", description: "Account created securely." });
      onAuthed?.();
      reset();
    } catch (e) {
      console.error(e);
      toast({ title: "Registration failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) return toast({ title: "Missing fields", description: "Enter email and password." });
    const user = db.getUser(email);
    if (!user) return toast({ title: "No account", description: "Register first.", variant: "destructive" });

    try {
      setLoading(true);
      // Validate password by attempting to decrypt private key
      await decryptPrivateKeyWithPassword(
        user.encryptedPrivateKeyB64,
        user.saltB64,
        user.ivB64,
        password,
        user.kdfIterations
      );
      db.setCurrentUserEmail(email);
      toast({ title: "Welcome back", description: "You are logged in." });
      onAuthed?.();
      reset();
    } catch (e) {
      console.error(e);
      toast({ title: "Invalid credentials", description: "Wrong password.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>{mode === "login" ? "Login" : "Create account"}</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login" onValueChange={(v) => setMode(v as any)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>
            <TabsContent value="login" className="space-y-4">
              <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button className="w-full" onClick={handleLogin} disabled={loading}>Sign in</Button>
            </TabsContent>
            <TabsContent value="register" className="space-y-4">
              <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button className="w-full" onClick={handleRegister} disabled={loading}>Create account</Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default AuthCard;
