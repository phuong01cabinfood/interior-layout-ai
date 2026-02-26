
export interface FurnitureItem {
  name: string;
  type: string;
  category: string;
  color: string; // Color name or Hex
  material: string;
  dimensionsCm: {
    length: number; // Front-to-back depth
    width: number;  // Side-to-side width
    height: number;
  };
  rotation?: number; // Rotation in degrees. 0 = Front faces "South" (Bottom of image)
  location: string;
  description: string;
  placement?: 'floor' | 'wall' | 'ceiling' | 'rug'; // New: Helps with 3D positioning
  position: {
    x: number; // Meters from room center
    y: number; // Meters from floor (elevation center for wall items)
    z: number; // Meters from room center
  };
  generatedImage?: string; // URL/Base64 of the isolated product image
  isGeneratingImage?: boolean; // Loading state
}

export interface DesignProject {
  id: string;
  timestamp: number;
  referenceImage: string; // Base64
  floorPlanImage: string; // Base64
  furnitureItems: FurnitureItem[];
  roomDimensions: {
    width: number; // Meters
    depth: number; // Meters
  };
  promptUsed: string;
  masterMoodboardImage?: string; // New: The generated collage image
  isGeneratingMoodboard?: boolean; // New: Loading state for the collage
}

export interface AppState {
  projects: DesignProject[];
  currentProject: DesignProject | null;
  isProcessing: boolean;
  apiKeySelected: boolean;
}
