import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';

interface FileDropzoneProps {
  accept: string;
  description?: string;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  title?: string;
}

export function isAcceptedFile(file: File, accept: string): boolean {
  const acceptedExtensions = accept
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.startsWith('.'));
  const acceptedMimeTypes = accept
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.includes('/'));
  return (
    acceptedExtensions.some((extension) => file.name.toLowerCase().endsWith(extension)) ||
    acceptedMimeTypes.includes((file.type ?? '').toLowerCase())
  );
}

export default function FileDropzone({
  accept,
  description = 'Files are processed locally in your browser.',
  disabled = false,
  onFiles,
  title = 'Drop files here',
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const forwardFiles = (files: FileList | null) => {
    if (files && files.length > 0)
      onFiles(Array.from(files).filter((file) => isAcceptedFile(file, accept)));
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    forwardFiles(event.target.files);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (!disabled) forwardFiles(event.dataTransfer.files);
  };

  return (
    <div
      className={`dropzone${isDragging ? ' dropzone-active' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept={accept}
        multiple
        disabled={disabled}
        onChange={handleInput}
      />
      <strong>{title}</strong>
      <span>{description}</span>
      <button
        type="button"
        className="button button-secondary"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        Choose files
      </button>
    </div>
  );
}
