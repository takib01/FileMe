import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SecretPromptDialogProps {
  open: boolean;
  title: string;
  placeholder?: string;
  submitLabel?: string;
  onCancel: () => void;
  onSubmit: (secret: string) => void;
}

const SecretPromptDialog = ({ open, title, placeholder, submitLabel = "Confirm", onCancel, onSubmit }: SecretPromptDialogProps) => {
  const [value, setValue] = useState("");
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription id="secret-desc" className="sr-only">Provide the required secret to proceed with decryption.</DialogDescription>
        </DialogHeader>
        <Input type="password" placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => { onSubmit(value); setValue(""); }}>{submitLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SecretPromptDialog;
