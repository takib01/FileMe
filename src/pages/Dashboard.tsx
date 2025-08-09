import { useEffect, useMemo, useState } from "react";
import NavBar from "@/components/NavBar";
import UploadDialog from "@/components/files/UploadDialog";
import FileCard from "@/components/files/FileCard";
import ShareDialog from "@/components/files/ShareDialog";
import SecretPromptDialog from "@/components/common/SecretPromptDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/utils/db";
import { toast } from "@/hooks/use-toast";
import {
  decryptAesGcm,
  decryptFileKeyWithPassphrase,
  decryptFileKeyWithRSA,
  decryptPrivateKeyWithPassword,
  importAesRaw,
  importPrivateKeyFromJwk,
  sha256Hex,
} from "@/utils/crypto";
import { base64ToBuf, bufToBase64 } from "@/utils/crypto";
import { FileRecord, ShareRecord } from "@/types";

const Dashboard = () => {
  const [email, setEmail] = useState(db.getCurrentUserEmail()!);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [sharesToMe, setSharesToMe] = useState<ShareRecord[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareFile, setShareFile] = useState<FileRecord | null>(null);

  const [promptOpen, setPromptOpen] = useState(false);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptHandler, setPromptHandler] = useState<(secret: string) => void>(() => () => {});

  const reload = () => {
    setFiles(db.getFiles(email));
    setSharesToMe(db.getSharesForUser(email));
  };

  useEffect(() => {
    reload();
  }, [email]);

  const onLogout = () => {
    setEmail("");
    window.location.href = "/";
  };

  const triggerDownload = (data: ArrayBuffer, filename: string) => {
    const blob = new Blob([data]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadOwn = (file: FileRecord) => {
    const needsPassphrase = file.keyEncryption === "passphrase";
    setPromptTitle(needsPassphrase ? "Enter file passphrase" : "Enter your account password");
    setPromptHandler(() => async (secret: string) => {
      try {
        let aesRaw: ArrayBuffer;
        if (needsPassphrase) {
          if (!file.keySaltB64 || !file.keyIvB64) throw new Error("Missing params");
          aesRaw = await decryptFileKeyWithPassphrase(
            file.encryptedFileKeyB64,
            file.keySaltB64,
            file.keyIvB64,
            secret,
            file.passphraseKdfIterations
          );
        } else {
          const user = db.getUser(email)!;
          const privJwk = await decryptPrivateKeyWithPassword(
            user.encryptedPrivateKeyB64,
            user.saltB64,
            user.ivB64,
            secret,
            user.kdfIterations
          );
          const privKey = await importPrivateKeyFromJwk(privJwk);
          aesRaw = await decryptFileKeyWithRSA(file.encryptedFileKeyB64, privKey);
        }
        const aes = await importAesRaw(aesRaw);
        const plaintext = await decryptAesGcm(aes, base64ToBuf(file.encryptedContentB64), new Uint8Array(base64ToBuf(file.contentIvB64)));
        const hex = await sha256Hex(plaintext);
        if (hex !== file.sha256Hex) throw new Error("Integrity check failed");
        triggerDownload(plaintext, file.name);
        toast({ title: "Decrypted", description: "File downloaded." });
      } catch (e) {
        console.error(e);
        toast({ title: "Decryption failed", description: "Invalid secret or data", variant: "destructive" });
      } finally {
        setPromptOpen(false);
      }
    });
    setPromptOpen(true);
  };

  const handleDownloadShared = (share: ShareRecord) => {
    const file = db.getFileById(share.ownerEmail, share.fileId);
    if (!file) return toast({ title: "Missing file", variant: "destructive" });

    setPromptTitle("Enter your account password or file passphrase");
    setPromptHandler(() => async (secret: string) => {
      try {
        const me = db.getUser(email)!;
        let aesRaw: ArrayBuffer | null = null;

        // Strategy 1: Treat input as account password -> unlock private key -> decrypt shared key
        try {
          const privJwk = await decryptPrivateKeyWithPassword(
            me.encryptedPrivateKeyB64,
            me.saltB64,
            me.ivB64,
            secret,
            me.kdfIterations
          );
          const privKey = await importPrivateKeyFromJwk(privJwk);
          aesRaw = await decryptFileKeyWithRSA(share.encryptedFileKeyForRecipientB64, privKey);
        } catch (e) {
          // Strategy 2 (fallback): If the file was passphrase-protected, try the input as the file passphrase
          if (file.keyEncryption === "passphrase" && file.keySaltB64 && file.keyIvB64) {
            try {
              aesRaw = await decryptFileKeyWithPassphrase(
                file.encryptedFileKeyB64,
                file.keySaltB64,
                file.keyIvB64,
                secret,
                file.passphraseKdfIterations
              );
            } catch (_) {
              // ignore, will error out below if still null
            }
          }
        }

        if (!aesRaw) throw new Error("Authorization failed");

        const aesKeyBytes = new Uint8Array(aesRaw);
        if (aesKeyBytes.byteLength !== 32) throw new Error("Invalid file key length");
        const aes = await importAesRaw(aesKeyBytes.buffer);
        const plaintext = await decryptAesGcm(
          aes,
          base64ToBuf(file.encryptedContentB64),
          new Uint8Array(base64ToBuf(file.contentIvB64))
        );
        const hex = await sha256Hex(plaintext);
        if (hex !== file.sha256Hex) throw new Error("Integrity check failed");
        triggerDownload(plaintext, file.name);
        toast({ title: "Decrypted", description: "File downloaded." });
      } catch (e) {
        console.error(e);
        toast({ title: "Decryption failed", description: "Invalid secret or data", variant: "destructive" });
      } finally {
        setPromptOpen(false);
      }
    });
    setPromptOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar email={email} onLogout={onLogout} />
      <main className="container mx-auto flex-1 py-8">
        <h1 className="sr-only">Secure File Sharing Platform</h1>
        <div className="flex items-center justify-between pb-4">
          <UploadDialog ownerEmail={email} onUploaded={reload} />
        </div>
        <Tabs defaultValue="mine">
          <TabsList>
            <TabsTrigger value="mine">My Files</TabsTrigger>
            <TabsTrigger value="shared">Shared With Me</TabsTrigger>
          </TabsList>
          <TabsContent value="mine" className="mt-6">
            {files.length === 0 ? (
              <div className="text-center text-muted-foreground py-20">No files yet. Upload your first encrypted file.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {files.map((f) => (
                  <FileCard
                    key={f.id}
                    file={f}
                    ownerView
                    onDownload={() => handleDownloadOwn(f)}
                    onShare={() => { setShareFile(f); setShareOpen(true); }}
                  />
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="shared" className="mt-6">
            {sharesToMe.length === 0 ? (
              <div className="text-center text-muted-foreground py-20">No files shared with you yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sharesToMe.map((s) => {
                  const file = db.getFileById(s.ownerEmail, s.fileId);
                  if (!file) return null;
                  return (
                    <FileCard
                      key={s.id}
                      file={file}
                      onDownload={() => handleDownloadShared(s)}
                    />
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {shareFile && (
        <ShareDialog open={shareOpen} onOpenChange={setShareOpen} file={shareFile} ownerEmail={email} />
      )}

      <SecretPromptDialog
        open={promptOpen}
        title={promptTitle}
        placeholder="Enter secret"
        onCancel={() => setPromptOpen(false)}
        onSubmit={(s) => promptHandler(s)}
      />
    </div>
  );
};

export default Dashboard;
