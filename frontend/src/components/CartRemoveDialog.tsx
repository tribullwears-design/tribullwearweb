import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

type CartRemoveDialogProps = {
  itemName: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function CartRemoveDialog({ itemName, onCancel, onConfirm }: CartRemoveDialogProps) {
  return (
    <AlertDialog open={itemName !== null} onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent className="cart-remove-dialog" overlayClassName="cart-remove-dialog__overlay">
        <AlertDialogHeader className="cart-remove-dialog__header">
          <AlertDialogTitle className="cart-remove-dialog__title">Remove item from your cart?</AlertDialogTitle>
          <AlertDialogDescription className="cart-remove-dialog__description">
            Are you sure you want to remove “{itemName}” from your cart?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="cart-remove-dialog__footer">
          <AlertDialogCancel className="cart-remove-dialog__cancel">Keep in cart</AlertDialogCancel>
          <AlertDialogAction className="cart-remove-dialog__confirm" onClick={onConfirm}>Remove item</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
