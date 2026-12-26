import { TriangleExclamationPoint } from "lucide-react";
import { Button } from "./Button";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  title?: string;
  retryLabel?: string;
}

export function ErrorState({ message, onRetry, title = "The catalogue could not be loaded", retryLabel = "Try again" }: ErrorStateProps) {
  return (
    <div className="ap-callout" data-tone="problem" role="alert">
      <span className="ap-callout__icon" aria-hidden="true">
        <TriangleExclamationPoint size={18} />
      </span>
      <div className="ap-callout__body">
        <p className="ap-callout__title">{title}</p>
        <p className="ap-callout__text">{message}</p>
      </div>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
