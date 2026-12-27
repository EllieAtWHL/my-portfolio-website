'use client';

import { useId } from 'react';
import Image from 'next/image';
import { ModalShell } from './ModalShell';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  image?: string;
  additionalImages?: string[];
  description?: string;
  date?: string;
  additionalInfo?: string;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  image,
  additionalImages,
  description,
  date,
  additionalInfo,
}: ModalProps) {
  const titleId = useId();

  // The close button sits over the award photo, not in a row above it, so the
  // photo starts at the top of the card.
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} titleId={titleId} closeLabel="Close modal" closePlacement="overlay">
      {image && (
        // Award images come in assorted sizes: width/height 0 plus auto sizing lets
        // each one render at its own aspect ratio, capped by the max-width/height.
        <Image
          src={image}
          alt={title}
          width={0}
          height={0}
          sizes="90vw"
          style={{ width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: '80vh' }}
        />
      )}

      <h2 id={titleId} className="heading-2">
        {title}
      </h2>

      {description && <p>{description}</p>}

      {date && (
        <p>
          <strong>Date:</strong> {date}
        </p>
      )}

      {additionalImages && additionalImages.length > 0 && (
        <div className="additional-images">
          <h3 className="heading-3">Additional Images</h3>
          <div className="image-gallery">
            {additionalImages.map((img, index) => (
              <Image
                key={index}
                src={img}
                alt={`${title} (${index + 1})`}
                width={0}
                height={0}
                sizes="(min-width: 768px) 45vw, 90vw"
                style={{ width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: '40vh' }}
              />
            ))}
          </div>
        </div>
      )}

      {additionalInfo && (
        <div className="additional-info">
          <h3 className="heading-3">Additional Information</h3>
          <p>{additionalInfo}</p>
        </div>
      )}
    </ModalShell>
  );
}
