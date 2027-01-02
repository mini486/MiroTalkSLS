import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/lib/language";
import { Icon } from "./icon";

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copied: boolean;
  onCopy: () => void;
}

export function InviteDialog({ open, onOpenChange, copied, onCopy }: InviteDialogProps) {
  const { t } = useLanguage();
  const [qr, setQr] = useState("");
  const url = open ? window.location.href : "";

  // The code is drawn in the browser, so the room link is never sent to a QR service.
  useEffect(() => {
    if (!url) return;
    let active = true;
    QRCode.toDataURL(url, { width: 360, margin: 2 })
      .then((data) => active && setQr(data))
      .catch(() => active && setQr(""));
    return () => {
      active = false;
    };
  }, [url]);

  const mail = `mailto:?subject=${encodeURIComponent(t("Join my MiroTalkSLS meeting"))}&body=${encodeURIComponent(url)}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mt-invite-dialog">
        <DialogTitle className="text-center">{t("Invite to room")}</DialogTitle>
        {qr ? <img className="mt-invite-qr" src={qr} alt={t("QR code for the room link")} /> : null}
        <DialogDescription className="text-center">
          {t("Scan the QR code or send the link to invite people.")}
        </DialogDescription>
        <p className="mt-invite-url">{url}</p>
        <div className="mt-invite-actions">
          <button type="button" className="is-primary" onClick={onCopy}>
            <Icon name={copied ? "check" : "link"} /> {t(copied ? "Copied" : "Copy URL")}
          </button>
          <a href={mail}>{t("Invite by email")}</a>
          <button type="button" className="is-close" onClick={() => onOpenChange(false)}>{t("Close")}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
