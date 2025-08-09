import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { db } from "@/utils/db";
import { ShareRecord, FileRecord } from "@/types";
import { genId } from "@/utils/db";
import {
  decryptFileKeyWithPassphrase,
  decryptFileKeyWithRSA,
  decryptPrivateKeyWithPassword,
  importPrivateKeyFromJwk,
  importPublicKeyFromJwk,
  encryptFileKeyWithRSA,
  exportAesRaw,
} from "@/utils/crypto";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: FileRecord;
  ownerEmail: string;
}

const ShareDialog = ({ open, onOpenChange, file, ownerEmail }: ShareDialogProps) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [recipient, setRecipient] = useState("");
  const [secret, setSecret] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setRecipient("");
      setSecret("");
    }
  }, [open]);

  const isPassphrase = file.keyEncryption === "passphrase";

  const handleNext = () => {
    if (!recipient) return toast({ title: "Enter recipient email" });
    const user = db.getUser(recipient);
    if (!user) return toast({ title: "User not found", variant: "destructive" });
    if (recipient.toLowerCase() === ownerEmail.toLowerCase()) return toast({ title: "Cannot share with yourself", variant: "destructive" });
    setStep(2);
  };

  const handleShare = async () => {
    try {
      setLoading(true);
      // obtain raw AES key for the file
      let aesRaw: ArrayBuffer;
      if (isPassphrase) {
        if (!file.keySaltB64 || !file.keyIvB64) throw new Error("Missing key params");
        aesRaw = await decryptFileKeyWithPassphrase(
          file.encryptedFileKeyB64,
          file.keySaltB64,
          file.keyIvB64,
          secret,
          file.passphraseKdfIterations
        );
      } else {
        // use account password to unlock owner private key
        const owner = db.getUser(ownerEmail)!;
        const privJwk = await decryptPrivateKeyWithPassword(
          owner.encryptedPrivateKeyB64,
          owner.saltB64,
          owner.ivB64,
          secret,
          owner.kdfIterations
        );
        const privKey = await importPrivateKeyFromJwk(privJwk);
        aesRaw = await decryptFileKeyWithRSA(file.encryptedFileKeyB64, privKey);
      }

      const recipientUser = db.getUser(recipient)!;
      const recipientPub = await importPublicKeyFromJwk(recipientUser.publicKeyJwk);
      const encryptedForRecipient = await encryptFileKeyWithRSA(aesRaw, recipientPub);

      const share: ShareRecord = {
        id: genId("share"),
        fileId: file.id,
        ownerEmail,
        recipientEmail: recipient,
        encryptedFileKeyForRecipientB64: encryptedForRecipient,
        createdAt: new Date().toISOString(),
      };
      db.addShare(share);
      toast({ title: "Shared", description: `File shared with ${recipient}.` });
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast({ title: "Share failed", description: "Authorization failed or other error.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share file</DialogTitle>
          <DialogDescription id="share-desc" className="sr-only">Enter recipient email, then authorize to re-encrypt the file key for them.</DialogDescription>
        </DialogHeader>
        {step === 1 && (
          <div className="space-y-4">
            <Input type="email" placeholder="Recipient email" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            <div className="flex justify-end">
              <Button onClick={handleNext}>Next</Button>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <Input type="password" placeholder={isPassphrase ? "Enter file passphrase" : "Enter your account password"} value={secret} onChange={(e) => setSecret(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={handleShare} disabled={loading}>{loading ? "Encrypting..." : "Share"}</Button>
            </div>
          </div>
        )}
        <DialogFooter />
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
