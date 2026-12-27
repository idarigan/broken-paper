import { useState } from "react";
import { Trash2 } from "lucide-react";
import { IconButton, Modal } from "dara-ui";

const Confirm = ({ label, onConfirm }: { label: string; onConfirm: () => void }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton size="sm" color="danger" label={label} icon={<Trash2 size={16} />} onClick={() => setOpen(true)} />
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={label}
        size="sm"
        confirmText="Delete"
        cancelText="Keep"
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      >
        This cannot be undone.
      </Modal>
    </>
  );
};

export default Confirm;
