
import React from 'react';
import { FurnitureItem } from '../types';

interface MoodboardViewProps {
  items: FurnitureItem[];
  onGenerateImage: (index: number) => void;
  masterMoodboardImage?: string;
  isGeneratingMoodboard: boolean;
  onGenerateMasterMoodboard: () => void;
}

export const MoodboardView: React.FC<MoodboardViewProps> = ({ 
  items, 
  onGenerateImage, 
  masterMoodboardImage, 
  isGeneratingMoodboard, 
  onGenerateMasterMoodboard 
}) => {
  // Extract unique colors for a palette summary
  const palette = Array.from(new Set(items.map(i => i.color).filter(Boolean)));

  return (
    <div className="w-full h-full bg-slate-50 overflow-y-auto p-8">
      {/* Header & Master Board */}
      <div className="mb-12">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black text-slate-800 tracking-tight mb-2">Design Moodboard</h2>
          <p className="text-slate-500 text-sm">AI-curated product selection with isolated views & master collage</p>
        </div>

        {/* Master Collage Section */}
        <div className="max-w-4xl mx-auto bg-white rounded-2xl p-2 shadow-sm border border-slate-200 mb-8">
          <div className="relative w-full aspect-[16/9] bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center">
            {masterMoodboardImage ? (
              <img 
                src={masterMoodboardImage} 
                className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-700" 
                alt="Master Moodboard Collage" 
              />
            ) : (
              <div className="text-center p-8">
                {isGeneratingMoodboard ? (
                   <div className="flex flex-col items-center gap-4">
                     <div className="relative w-16 h-16">
                       <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                       <div className="absolute inset-0 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                     </div>
                     <div>
                       <h3 className="text-sm font-bold text-slate-800">Composing Master Collage...</h3>
                       <p className="text-xs text-slate-400">Arranging furniture, textures, and colors</p>
                     </div>
                   </div>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                     <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-2">
                        <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                     </div>
                     <button 
                       onClick={onGenerateMasterMoodboard}
                       className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2"
                     >
                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path></svg>
                       Generate Master Collage
                     </button>
                     <p className="text-xs text-slate-400 max-w-xs mx-auto">Create a professional "flat lay" style collage of all items with color palettes and aesthetic arrangement.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Palette Strip */}
        <div className="flex justify-center gap-4 flex-wrap">
          {palette.map((color, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2 group">
              <div 
                className="w-10 h-10 rounded-full shadow-md border-2 border-white ring-1 ring-slate-100 group-hover:scale-110 transition-transform"
                style={{ backgroundColor: color }}
              />
              <span className="text-[10px] text-slate-400 font-mono opacity-0 group-hover:opacity-100 transition-opacity uppercase">
                {color}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Grid Layout */}
      <h3 className="text-lg font-bold text-slate-800 mb-4 px-2">Individual Items</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((item, idx) => (
          <div key={idx} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-slate-100 flex flex-col group h-full">
            {/* Image Area */}
            <div className="h-48 w-full relative bg-gray-50 flex items-center justify-center p-4">
              {item.generatedImage ? (
                <div className="relative w-full h-full">
                  <img 
                    src={item.generatedImage} 
                    className="w-full h-full object-contain mix-blend-multiply transition-transform duration-700 group-hover:scale-105" 
                    alt={item.name}
                  />
                  {/* Color Note Overlay */}
                  <div className="absolute bottom-0 right-0 flex items-center gap-1 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-tl-lg border-t border-l border-slate-100 shadow-sm">
                    <div className="w-3 h-3 rounded-full border border-slate-200" style={{ backgroundColor: item.color }}></div>
                    <span className="text-[10px] font-mono font-bold text-slate-600">{item.color}</span>
                  </div>
                </div>
              ) : (
                <>
                  <div 
                    className="absolute inset-0 opacity-10"
                    style={{ backgroundColor: item.color || '#e2e8f0' }}
                  />
                  <div className="z-10 text-center">
                    {item.isGeneratingImage ? (
                       <div className="flex flex-col items-center gap-2">
                         <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                         <span className="text-[10px] font-bold text-indigo-600">Creating Product Shot...</span>
                       </div>
                    ) : (
                      <button 
                        onClick={() => onGenerateImage(idx)}
                        className="px-4 py-2 bg-white border border-indigo-100 text-indigo-600 text-xs font-bold rounded-lg shadow-sm hover:bg-indigo-50 hover:border-indigo-200 transition-all flex items-center gap-2"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                        Generate Visual
                      </button>
                    )}
                  </div>
                </>
              )}
              
              {!item.generatedImage && !item.isGeneratingImage && (
                <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-slate-800 shadow-sm border border-slate-100">
                  {item.material || 'Material'}
                </div>
              )}
            </div>

            {/* Content */}
            <div className="p-5 flex-1 flex flex-col">
              <div className="mb-2">
                <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wide">{item.category}</span>
                <h3 className="text-lg font-bold text-slate-800 leading-tight">{item.name}</h3>
              </div>

              <p className="text-xs text-slate-500 line-clamp-3 mb-4 flex-1">
                {item.description}
              </p>

              <div className="pt-4 border-t border-slate-50 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>W: {item.dimensionsCm?.width}cm</span>
                <span>H: {item.dimensionsCm?.height}cm</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {items.length === 0 && (
        <div className="text-center py-20 opacity-50">
          <p>No furniture items detected to generate moodboard.</p>
        </div>
      )}
    </div>
  );
};
