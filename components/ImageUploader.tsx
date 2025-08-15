import React, { useState, useRef } from 'react';
import { UploadIcon, AnalyzeIcon } from './icons';
import Spinner from './Spinner';

interface ImageUploaderProps {
    onAnalyze: (base64Image: string) => void;
    isLoading: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onAnalyze, isLoading }) => {
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setSelectedImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleAnalyzeClick = () => {
        if (selectedImage) {
            // The data URL includes a prefix "data:image/...;base64,", we need to strip it.
            const base64Data = selectedImage.split(',')[1];
            onAnalyze(base64Data);
        }
    };
    
    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.remove('border-brand-accent');
        const file = event.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setSelectedImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
    };
    
    const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.add('border-brand-accent');
    };
    
    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.remove('border-brand-accent');
    };

    return (
        <div className="bg-white p-4 rounded-xl shadow-lg w-full flex-shrink-0">
            <h2 className="text-lg font-semibold text-brand-blue mb-3 select-none">Upload a Bill or Receipt</h2>
            <div 
                className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center cursor-pointer hover:border-brand-blue transition-all focus:outline-none focus:ring-2 focus:ring-brand-accent"
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                tabIndex={0}
                role="button"
                aria-label="Upload image"
            >
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept="image/*"
                />
                {!selectedImage && (
                    <div className="flex flex-col items-center text-slate-500 text-sm">
                        <div className="scale-90 -mb-1"><UploadIcon /></div>
                        <p className="select-none leading-snug">Drag & drop or click to choose.</p>
                        <p className="text-[10px] text-slate-400 mt-1 select-none">PNG/JPG/GIF &lt; 10MB</p>
                    </div>
                )}
                {selectedImage && (
                    <div className="relative">
                        <img src={selectedImage} alt="Preview" className="mx-auto max-h-44 rounded-lg shadow-md" />
                        <p className="text-xs text-slate-600 mt-2 truncate select-none">{imageFile?.name}</p>
                    </div>
                )}
            </div>
            {selectedImage && (
                <div className="mt-4 flex justify-end">
                    <button
                        onClick={handleAnalyzeClick}
                        disabled={isLoading}
                        className="flex items-center justify-center bg-brand-blue hover:bg-sky-900 text-white font-semibold py-2 px-4 rounded-lg shadow-md text-sm transition-all disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent"
                    >
                        {isLoading ? <Spinner /> : <AnalyzeIcon />}
                        <span className="ml-1">{isLoading ? 'Analyzing...' : 'Analyze'}</span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default ImageUploader;