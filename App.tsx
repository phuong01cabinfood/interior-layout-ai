
import React, { useState, useEffect, useRef } from 'react';
import { DesignProject, FurnitureItem } from './types';
import { GeminiService } from './services/geminiService';
import { ThreeDViewer } from './components/ThreeDViewer';
import { MoodboardView } from './components/MoodboardView';

const App: React.FC = () => {
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [currentProject, setCurrentProject] = useState<DesignProject | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [viewMode, setViewMode] = useState<'2d' | '3d' | 'moodboard'>('2d');
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null); // New State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]); // To scroll to item

  useEffect(() => {
    const saved = localStorage.getItem('interior_projects_v2');
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }

    const checkKey = async () => {
      // @ts-ignore
      if (window.aistudio?.hasSelectedApiKey) {
        // @ts-ignore
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      } else {
        setHasApiKey(true);
      }
    };
    checkKey();
  }, []);

  useEffect(() => {
    localStorage.setItem('interior_projects_v2', JSON.stringify(projects));
  }, [projects]);

  // Scroll to selected item in list when selected from 3D
  useEffect(() => {
    if (selectedItemIndex !== null && itemRefs.current[selectedItemIndex]) {
      itemRefs.current[selectedItemIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedItemIndex]);

  const handleOpenKeySelector = async () => {
    // @ts-ignore
    if (window.aistudio?.openSelectKey) {
      // @ts-ignore
      await window.aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      await processProject(base64);
    };
    reader.readAsDataURL(file);
  };

  const processProject = async (referenceBase64: string) => {
    setIsProcessing(true);
    setError(null);
    setSelectedItemIndex(null);
    try {
      const analysis = await GeminiService.analyzeInterior(referenceBase64);
      const floorPlanBase64 = await GeminiService.generateFloorPlan(analysis.prompt);

      const newProject: DesignProject = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        referenceImage: referenceBase64,
        floorPlanImage: floorPlanBase64,
        furnitureItems: analysis.items || [],
        promptUsed: analysis.prompt,
        roomDimensions: analysis.roomDimensions
      };

      setProjects(prev => [newProject, ...prev]);
      setCurrentProject(newProject);
      setViewMode('3d');
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes("Requested entity was not found")) {
        setError("API Key Error. Please re-select your key.");
        setHasApiKey(false);
      } else {
        setError("Failed to generate layout. Please check your image and try again.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateItemImage = async (itemIndex: number) => {
    if (!currentProject) return;

    // Update state to loading
    const updatedItemsLoading = [...currentProject.furnitureItems];
    updatedItemsLoading[itemIndex] = { ...updatedItemsLoading[itemIndex], isGeneratingImage: true };
    const updatedProjectLoading = { ...currentProject, furnitureItems: updatedItemsLoading };
    
    setCurrentProject(updatedProjectLoading);
    setProjects(prev => prev.map(p => p.id === updatedProjectLoading.id ? updatedProjectLoading : p));

    try {
      const item = currentProject.furnitureItems[itemIndex];
      // Pass reference image to ensure accuracy
      const imageBase64 = await GeminiService.generateProductImage(item, currentProject.referenceImage);

      // Update state with result
      const updatedItemsDone = [...currentProject.furnitureItems];
      updatedItemsDone[itemIndex] = { 
        ...updatedItemsDone[itemIndex], 
        isGeneratingImage: false,
        generatedImage: imageBase64
      };
      
      const updatedProjectDone = { ...currentProject, furnitureItems: updatedItemsDone };
      setCurrentProject(updatedProjectDone);
      setProjects(prev => prev.map(p => p.id === updatedProjectDone.id ? updatedProjectDone : p));

    } catch (err) {
      console.error("Failed to generate item image", err);
      // Revert loading state
      const updatedItemsError = [...currentProject.furnitureItems];
      updatedItemsError[itemIndex] = { ...updatedItemsError[itemIndex], isGeneratingImage: false };
      const updatedProjectError = { ...currentProject, furnitureItems: updatedItemsError };
      setCurrentProject(updatedProjectError);
      setProjects(prev => prev.map(p => p.id === updatedProjectError.id ? updatedProjectError : p));
      
      alert("Could not generate image for this item. Please try again.");
    }
  };

  const handleGenerateMasterMoodboard = async () => {
    if (!currentProject) return;

    const updatedProjectLoading = { ...currentProject, isGeneratingMoodboard: true };
    setCurrentProject(updatedProjectLoading);
    setProjects(prev => prev.map(p => p.id === updatedProjectLoading.id ? updatedProjectLoading : p));

    try {
      // Pass the reference image to the service to ensure style/shape consistency
      const collageBase64 = await GeminiService.generateMoodboardCollage(
        currentProject.furnitureItems, 
        currentProject.referenceImage
      );

      const updatedProjectDone = { 
        ...currentProject, 
        isGeneratingMoodboard: false,
        masterMoodboardImage: collageBase64
      };
      setCurrentProject(updatedProjectDone);
      setProjects(prev => prev.map(p => p.id === updatedProjectDone.id ? updatedProjectDone : p));
    } catch (err) {
      console.error("Failed to generate moodboard", err);
      const updatedProjectError = { ...currentProject, isGeneratingMoodboard: false };
      setCurrentProject(updatedProjectError);
      setProjects(prev => prev.map(p => p.id === updatedProjectError.id ? updatedProjectError : p));
      alert("Could not generate moodboard collage. Please try again.");
    }
  };

  const exportProjectJson = (project: DesignProject) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `interior-design-${(project.id || 'export').slice(0, 8)}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const exportItemJson = (item: FurnitureItem) => {
    const name = String(item?.name || 'furniture-item');
    const safeName = name.replace(/\s+/g, '-').toLowerCase();
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(item, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${safeName}-spec.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const importProjectJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string) as DesignProject;
        if (imported.id && imported.floorPlanImage) {
          setProjects(prev => {
            if (prev.find(p => p.id === imported.id)) return prev;
            return [imported, ...prev];
          });
          setCurrentProject(imported);
          setViewMode('3d');
          setSelectedItemIndex(null);
        }
      } catch (err) {
        alert("Invalid project file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">SpatialInterior AI</h1>
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">3D Layout Pro</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!hasApiKey && (
            <button onClick={handleOpenKeySelector} className="px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold hover:bg-amber-100 transition-colors">
              Set API Key
            </button>
          )}
          
          <label className="cursor-pointer px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold transition-colors flex items-center gap-2">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
            Import Project
            <input type="file" className="hidden" accept=".json" onChange={importProjectJson} />
          </label>

          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing || !hasApiKey}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all shadow-md ${
              isProcessing || !hasApiKey 
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none' 
              : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95'
            }`}
          >
            {isProcessing ? (
              <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
            )}
            Analyze New Space
            <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 overflow-hidden">
        {/* History Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 overflow-y-auto hidden lg:block">
          <div className="p-4">
            <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Saved Concepts</h2>
            <div className="space-y-3">
              {projects.length === 0 && (
                <div className="p-6 text-center border-2 border-dashed border-slate-100 rounded-xl">
                   <p className="text-xs text-slate-400 italic">No history yet</p>
                </div>
              )}
              {projects.map(project => (
                <div 
                  key={project.id}
                  onClick={() => { setCurrentProject(project); setViewMode('3d'); setSelectedItemIndex(null); }}
                  className={`group p-2 rounded-xl border transition-all cursor-pointer ${
                    currentProject?.id === project.id 
                    ? 'border-indigo-500 bg-indigo-50 shadow-sm' 
                    : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <div className="flex gap-2">
                    <img src={project.floorPlanImage} className="w-12 h-12 rounded-lg bg-white border border-slate-100 object-contain" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{project.furnitureItems?.[0]?.name || 'Modern Room'}</p>
                      <p className="text-[10px] text-slate-400">{new Date(project.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Viewport Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {error && (
            <div className="p-4 bg-red-50 text-red-700 text-sm font-medium border-b border-red-100 flex justify-between items-center">
              <span>{error}</span>
              <button onClick={() => setError(null)} className="text-red-900 hover:text-red-700">✕</button>
            </div>
          )}
          {currentProject ? (
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Visuals Pane */}
              <div className="flex-1 relative flex flex-col bg-slate-100 p-4 gap-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex bg-white rounded-lg p-1 shadow-sm border border-slate-200">
                    <button 
                      onClick={() => setViewMode('2d')}
                      className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === '2d' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                      2D Layout
                    </button>
                    <button 
                      onClick={() => setViewMode('3d')}
                      className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === '3d' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                      3D Perspective
                    </button>
                    <button 
                      onClick={() => setViewMode('moodboard')}
                      className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === 'moodboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                      Moodboard
                    </button>
                  </div>
                  
                  <button 
                    onClick={() => exportProjectJson(currentProject)}
                    className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:shadow-md transition-all flex items-center gap-2"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                    Full Package Export
                  </button>
                </div>

                <div className="flex-1 min-h-0 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
                  {viewMode === '2d' && (
                    <div className="w-full h-full flex items-center justify-center p-4">
                      <img src={currentProject.floorPlanImage} className="max-w-full max-h-full object-contain" />
                    </div>
                  )}
                  {viewMode === '3d' && (
                    <ThreeDViewer 
                      items={currentProject.furnitureItems || []} 
                      roomDimensions={currentProject.roomDimensions}
                      selectedIndex={selectedItemIndex}
                      onSelect={setSelectedItemIndex}
                    />
                  )}
                  {viewMode === 'moodboard' && (
                    <MoodboardView 
                      items={currentProject.furnitureItems || []} 
                      onGenerateImage={handleGenerateItemImage}
                      masterMoodboardImage={currentProject.masterMoodboardImage}
                      isGeneratingMoodboard={currentProject.isGeneratingMoodboard || false}
                      onGenerateMasterMoodboard={handleGenerateMasterMoodboard}
                    />
                  )}
                </div>

                {/* Reference Float */}
                <div className="absolute top-20 right-8 w-48 h-48 bg-white/90 backdrop-blur-md p-2 rounded-xl shadow-2xl border border-white/50 group hover:scale-105 transition-transform z-10">
                  <p className="text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-tighter">Reference</p>
                  <img src={currentProject.referenceImage} className="w-full h-36 object-cover rounded-lg" />
                </div>
              </div>

              {/* Data Pane */}
              <div className="w-full md:w-96 bg-white border-l border-slate-200 flex flex-col overflow-hidden hidden xl:flex">
                <div className="p-6 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-800">Spatial Analysis</h3>
                  <p className="text-xs text-slate-400">Detected components & technical data</p>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {(currentProject.furnitureItems || []).map((item, idx) => (
                    <div 
                      key={idx} 
                      ref={el => { itemRefs.current[idx] = el; }}
                      onClick={() => setSelectedItemIndex(idx)}
                      className={`group p-4 rounded-xl border transition-all cursor-pointer ${
                        selectedItemIndex === idx
                        ? 'bg-indigo-50 border-indigo-600 ring-1 ring-indigo-200 shadow-md transform scale-[1.02]' 
                        : 'bg-slate-50 border-slate-100 hover:border-indigo-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className={`text-[10px] font-bold uppercase transition-colors ${selectedItemIndex === idx ? 'text-indigo-700' : 'text-indigo-500'}`}>{item?.category || 'General'}</p>
                          <h4 className="text-sm font-bold text-slate-800">{item?.name || 'Unnamed Item'}</h4>
                        </div>
                        <button 
                          onClick={(e) => { e.stopPropagation(); exportItemJson(item); }}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-100 rounded-md transition-colors"
                          title="Export Item JSON"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"></path></svg>
                        </button>
                      </div>
                      
                      {item.generatedImage && (
                        <div className="mb-3 w-full h-32 bg-white rounded-lg border border-slate-100 flex items-center justify-center p-2">
                          <img 
                            src={item.generatedImage} 
                            alt={item.name} 
                            className="max-w-full max-h-full object-contain mix-blend-multiply" 
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="bg-white/50 p-2 rounded border border-slate-100">
                          <p className="text-[8px] text-slate-400 uppercase">Material</p>
                          <p className="text-[10px] font-bold text-slate-700">{item?.material || 'Unknown'}</p>
                        </div>
                        <div className="bg-white/50 p-2 rounded border border-slate-100">
                          <p className="text-[8px] text-slate-400 uppercase">Color</p>
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full border border-slate-200" style={{ backgroundColor: item?.color || '#ccc' }}></div>
                            <p className="text-[10px] font-bold text-slate-700">{item?.color || 'N/A'}</p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">Dimensions (L/W/H):</span>
                          <span className="font-mono font-bold text-indigo-600">
                            {item?.dimensionsCm?.length || 0}x{item?.dimensionsCm?.width || 0}x{item?.dimensionsCm?.height || 0}cm
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">Position (M):</span>
                          <span className="font-mono text-slate-500">{item?.position?.x || 0}, {item?.position?.z || 0}</span>
                        </div>
                      </div>

                      <p className="mt-3 text-[11px] text-slate-500 leading-relaxed italic line-clamp-2">{item?.description || 'No description available.'}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-12">
              {isProcessing ? (
                <div className="text-center">
                  <div className="relative w-32 h-32 mx-auto mb-8">
                     <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                     <div className="absolute inset-0 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                     <div className="absolute inset-0 flex items-center justify-center">
                        <svg className="w-10 h-10 text-indigo-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
                     </div>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 mb-2">Architecting 3D Scene...</h3>
                  <p className="text-slate-500 max-w-sm mx-auto">Analyzing geometry, materials, and depth markers to reconstruct your vision in digital space.</p>
                </div>
              ) : (
                <div className="max-w-md text-center">
                  <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-8 rotate-3 shadow-xl shadow-indigo-100">
                    <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
                  </div>
                  <h2 className="text-3xl font-black text-slate-800 mb-4 tracking-tight">Interior Intelligence</h2>
                  <p className="text-slate-500 mb-8 leading-relaxed">
                    Upload any interior photo to instantly generate 2D architectural blueprints and interactive 3D spatial models with full product specs.
                  </p>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!hasApiKey}
                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-2xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all"
                  >
                    Start Analysis
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeIn { animation: fadeIn 0.4s ease-out forwards; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default App;
