import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { db } from "@/utils/db";
import { genId } from "@/utils/db";
import {
  KDF_ITERATIONS,
  bufToBase64,
  encryptFileKeyWithPassphrase,
  encryptFileKeyWithRSA,
  exportAesRaw,
  generateFileAesKey,
  importPublicKeyFromJwk,
  encryptAesGcm,
  sha256Hex,
} from "@/utils/crypto";
import { FileRecord } from "@/types";

interface UploadDialogProps {
  ownerEmail: string;
  onUploaded: () => void;
}

const UploadDialog = ({ ownerEmail, onUploaded }: UploadDialogProps) => {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!file) return toast({ title: "Select a file", description: "Choose a file to upload.", variant: "destructive" });
    try {
      setLoading(true);
      const arrayBuf = await file.arrayBuffer();
      const aesKey = await generateFileAesKey();
      const { ciphertext, iv } = await encryptAesGcm(aesKey, arrayBuf);
      const shaHex = await sha256Hex(arrayBuf);
      const aesRaw = await exportAesRaw(aesKey);

      let keyEncryption: "passphrase" | "rsa" = passphrase ? "passphrase" : "rsa";
      let encryptedFileKeyB64 = "";
      let keySaltB64: string | undefined;
      let keyIvB64: string | undefined;
      let passphraseKdfIterations: number | undefined;

      if (keyEncryption === "passphrase") {
        const encRes = await encryptFileKeyWithPassphrase(aesRaw, passphrase);
        encryptedFileKeyB64 = encRes.encryptedB64;
        keySaltB64 = encRes.saltB64;
        keyIvB64 = encRes.ivB64;
        passphraseKdfIterations = encRes.iterations;
      } else {
        const user = db.getUser(ownerEmail)!;
        const pub = await importPublicKeyFromJwk(user.publicKeyJwk);
        encryptedFileKeyB64 = await encryptFileKeyWithRSA(aesRaw, pub);
      }

      const record: FileRecord = {
        id: genId("file"),
        ownerEmail,
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        createdAt: new Date().toISOString(),
        encryptedContentB64: bufToBase64(ciphertext),
        contentIvB64: bufToBase64(iv.buffer),
        sha256Hex: shaHex,
        keyEncryption,
        encryptedFileKeyB64,
        keySaltB64,
        keyIvB64,
        passphraseKdfIterations,
      };

      db.saveFile(ownerEmail, record);
      toast({ title: "Uploaded", description: "File encrypted and saved." });
      setOpen(false);
      setFile(null);
      setPassphrase("");
      onUploaded();
    } catch (e) {
      console.error(e);
      toast({ title: "Upload failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Upload</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload encrypted file</DialogTitle>
          <DialogDescription id="upload-desc" className="sr-only">Select a file and optionally set a passphrase to encrypt the file key.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <Input type="password" placeholder="Optional passphrase (for file key)" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
        </div>
        <DialogFooter>
          <Button onClick={onSubmit} disabled={loading}>{loading ? "Encrypting..." : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UploadDialog;
