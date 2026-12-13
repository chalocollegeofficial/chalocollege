import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';

const DEFAULT_IMAGE_WIDTH = 1200;
const DEFAULT_IMAGE_HEIGHT = 800;

const ImageGallery = ({
  images,
  alt = 'Gallery',
  className = 'h-64',
  imageClassName = '',
  width = DEFAULT_IMAGE_WIDTH,
  height = DEFAULT_IMAGE_HEIGHT,
  sizes = '(min-width: 768px) 50vw, 100vw',
  srcSet,
  priority = false,
  loading,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const carouselId = useId();

  const validImages = useMemo(() => {
    let imageList = [];

    try {
      if (Array.isArray(images)) {
        imageList = images;
      } else if (typeof images === 'string' && images.trim()) {
        imageList = images.trim().startsWith('[') ? JSON.parse(images) : [images];
      }
    } catch (error) {
      console.error('Image parsing error', error);
    }

    return imageList.filter(
      (image) => typeof image === 'string' && image.trim().length > 5
    );
  }, [images]);

  useEffect(() => {
    setCurrentIndex((index) => (index < validImages.length ? index : 0));
  }, [validImages.length]);

  if (validImages.length === 0) {
    return (
      <div
        className={`bg-gray-200 flex items-center justify-center ${className}`}
        role="img"
        aria-label={`No images available for ${alt}`}
      >
        <ImageIcon className="h-12 w-12 text-gray-400" aria-hidden="true" />
      </div>
    );
  }

  const visibleIndex = Math.min(currentIndex, validImages.length - 1);
  const currentImage = validImages[visibleIndex];
  const resolvedLoading = loading ?? (priority ? 'eager' : 'lazy');
  const resolvedFetchPriority = priority ? 'high' : 'auto';
  const resolvedSrcSet = typeof srcSet === 'function' ? srcSet(currentImage) : srcSet;
  const imageAlt =
    validImages.length === 1
      ? alt
      : `${alt}, image ${visibleIndex + 1} of ${validImages.length}`;

  const nextSlide = (event) => {
    event?.stopPropagation();
    setCurrentIndex((index) => (index + 1) % validImages.length);
  };

  const prevSlide = (event) => {
    event?.stopPropagation();
    setCurrentIndex((index) => (index === 0 ? validImages.length - 1 : index - 1));
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prevSlide(event);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      nextSlide(event);
    }
  };

  return (
    <div
      className={`relative group w-full overflow-hidden bg-gray-100 ${className}`}
      role="group"
      aria-roledescription="carousel"
      aria-label={`${alt} image gallery`}
      onKeyDown={handleKeyDown}
    >
      <img
        id={carouselId}
        src={currentImage}
        srcSet={resolvedSrcSet}
        sizes={resolvedSrcSet ? sizes : undefined}
        alt={imageAlt}
        width={width}
        height={height}
        loading={resolvedLoading}
        fetchPriority={resolvedFetchPriority}
        decoding="async"
        className={`w-full h-full object-cover transition-transform duration-500 ${imageClassName}`}
      />

      {validImages.length > 1 && (
        <>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            Showing image {visibleIndex + 1} of {validImages.length}
          </p>

          <button
            onClick={prevSlide}
            type="button"
            aria-label={`Previous image of ${alt}`}
            aria-controls={carouselId}
            className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-opacity z-10"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <button
            onClick={nextSlide}
            type="button"
            aria-label={`Next image of ${alt}`}
            aria-controls={carouselId}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-opacity z-10"
          >
            <ChevronRight size={24} aria-hidden="true" />
          </button>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {validImages.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setCurrentIndex(index);
                }}
                aria-label={`Show image ${index + 1} of ${validImages.length}`}
                aria-controls={carouselId}
                aria-current={index === visibleIndex ? 'true' : undefined}
                className="h-6 w-6 flex items-center justify-center rounded-full hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 rounded-full transition-all ${
                    index === visibleIndex ? 'bg-white w-4' : 'bg-white/60 w-2'
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default ImageGallery;
