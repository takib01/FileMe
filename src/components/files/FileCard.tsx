import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileRecord } from "@/types";

interface FileCardProps {
  file: FileRecord;
  ownerView?: boolean;
  onDownload: () => void;
  onShare?: () => void;
}

const formatBytes = (bytes: number) => {
  const sizes = ["B", "KB", "MB", "GB"];
  if (bytes === 0) return "0 B";
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
};

const FileCard = ({ file, ownerView, onDownload, onShare }: FileCardProps) => {
  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="text-base font-medium line-clamp-1">{file.name}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground space-y-1">
        <p>Size: {formatBytes(file.size)}</p>
        <p>Date: {new Date(file.createdAt).toLocaleString()}</p>
        <p>Key: {file.keyEncryption === "passphrase" ? "Passphrase-derived" : "RSA (account)"}</p>
      </CardContent>
      <CardFooter className="mt-auto flex gap-2">
        <Button onClick={onDownload}>Download</Button>
        {ownerView && onShare && <Button variant="secondary" onClick={onShare}>Share</Button>}
      </CardFooter>
    </Card>
  );
};

export default FileCard;
