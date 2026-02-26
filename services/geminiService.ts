
import { GoogleGenAI, Type } from "@google/genai";
import { FurnitureItem } from "../types";

export class GeminiService {
  private static async getAI() {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  static async analyzeInterior(base64Image: string): Promise<{ items: FurnitureItem[], prompt: string, roomDimensions: { width: number, depth: number } }> {
    const ai = await this.getAI();
    const model = 'gemini-3-flash-preview';

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image.split(',')[1] || base64Image,
            },
          },
          {
            text: `Analyze this interior image (top-down or perspective) to reconstruct a precise 3D scene.
            
            CRITICAL TASKS:
            1. DETECT EVERY SINGLE ITEM: Include sofas, armchairs, coffee tables, rugs, side tables, lamps (floor/table), and especially WALL ART/PAINTINGS.
            2. Room Dimensions: Estimate total Width (Left-Right) and Depth (Front-Back) in meters.
            
            FOR EACH ITEM, DETERMINE:
            - placement: 'floor' (standard furniture), 'wall' (paintings, sconces), 'rug' (flat on floor), or 'ceiling'.
            - dimensionsCm: 
               * Width = Size from left side to right side of the object itself.
               * Length = Size from front to back. (e.g., A sofa is usually Width > Length).
               * Height = Vertical size.
            - position (Meters, relative to Room Center 0,0):
               * x: Negative = Left side of image, Positive = Right side.
               * z: Negative = Top/Back of image, Positive = Bottom/Front.
               * y: Elevation from floor in meters. (Important: Wall paintings should have y > 1.0).
            - rotation (Degrees 0-360):
               * DEFINE 0 DEGREES: The "Front" of the object faces the BOTTOM of the image (South).
               * 90 DEGREES: Front faces LEFT (West).
               * 180 DEGREES: Front faces TOP (North).
               * 270 DEGREES: Front faces RIGHT (East).
               * Example: A sofa against the Top wall facing the camera (Bottom) has rotation 0.
               * Example: A painting on the Top wall facing the room (Bottom) has rotation 0.
            
            3. Generate a floor plan prompt.
            `
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            roomDimensions: {
              type: Type.OBJECT,
              properties: {
                width: { type: Type.NUMBER, description: "Total room width in meters" },
                depth: { type: Type.NUMBER, description: "Total room depth in meters" }
              },
              required: ["width", "depth"]
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  type: { type: Type.STRING },
                  category: { type: Type.STRING },
                  color: { type: Type.STRING },
                  material: { type: Type.STRING },
                  placement: { type: Type.STRING, enum: ['floor', 'wall', 'ceiling', 'rug'] },
                  dimensionsCm: {
                    type: Type.OBJECT,
                    properties: {
                      length: { type: Type.NUMBER, description: "Depth (Front-to-Back)" },
                      width: { type: Type.NUMBER, description: "Width (Side-to-Side)" },
                      height: { type: Type.NUMBER }
                    },
                    required: ["length", "width", "height"]
                  },
                  rotation: { type: Type.NUMBER, description: "0=Faces Bottom/South, 90=Faces Left/West, 180=Faces Top/North, 270=Faces Right/East" },
                  location: { type: Type.STRING },
                  description: { type: Type.STRING },
                  position: {
                    type: Type.OBJECT,
                    properties: {
                      x: { type: Type.NUMBER, description: "Meters from center (-Left / +Right)" },
                      y: { type: Type.NUMBER, description: "Elevation from floor in Meters" },
                      z: { type: Type.NUMBER, description: "Meters from center (-Back / +Front)" }
                    },
                    required: ["x", "y", "z"]
                  }
                },
                required: ["name", "type", "category", "color", "material", "dimensionsCm", "rotation", "location", "description", "position", "placement"]
              }
            },
            promptForFloorPlan: {
              type: Type.STRING
            }
          },
          required: ["items", "promptForFloorPlan", "roomDimensions"]
        }
      }
    });

    const data = JSON.parse(response.text || '{}');
    
    // Fallback defaults if AI misses
    const roomDims = data.roomDimensions || { width: 5, depth: 5 };
    
    return {
      items: data.items || [],
      prompt: data.promptForFloorPlan || "A 2D top-down architectural floor plan in metric units.",
      roomDimensions: roomDims
    };
  }

  static async generateFloorPlan(prompt: string): Promise<string> {
    const ai = await this.getAI();
    const model = 'gemini-3-pro-image-preview';

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [{ text: `High-quality 2D architectural floor plan, black and white blueprint style, top-down view, centered on a white background. Layout details: ${prompt}. IMPORTANT: Use Metric System (cm) for any dimensions, labels, or scale bars in the image. Do not use Imperial units (feet/inches).` }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: "1K"
        }
      }
    });

    let base64Result = "";
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        base64Result = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }

    if (!base64Result) throw new Error("No floor plan generated.");
    return base64Result;
  }

  static async generateProductImage(item: FurnitureItem, referenceImage: string): Promise<string> {
    const ai = await this.getAI();
    const model = 'gemini-3-pro-image-preview';
    
    const prompt = `
    Create a professional, isolated product photography shot of the specific "${item.name}" detected in the provided reference image.

    Target Item Details:
    - Name: ${item.name}
    - Category: ${item.category}
    - Material: ${item.material}
    - Color: ${item.color}

    INSTRUCTIONS:
    1. Look at the provided reference image and identify this specific furniture piece.
    2. Generate an image of ONLY this item on a pure white background (#FFFFFF).
    3. You MUST REPLICATE the exact shape, texture, upholstery style, and design details seen in the reference image. Do not invent a new design.
    4. View: Perspective/34 view ideal for a product catalog.
    5. Lighting: Studio lighting, soft shadows, high resolution 4k.
    `;

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: referenceImage.split(',')[1] || referenceImage,
            },
          },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: "1K"
        }
      }
    });

    let base64Result = "";
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        base64Result = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }

    if (!base64Result) throw new Error("No product image generated.");
    return base64Result;
  }

  static async generateMoodboardCollage(items: FurnitureItem[], referenceImage: string): Promise<string> {
    const ai = await this.getAI();
    const model = 'gemini-3-pro-image-preview';

    const itemDescriptions = items.slice(0, 8).map(i => `${i.name} (${i.color} ${i.material})`).join(', ');

    const prompt = `Create a professional interior design moodboard collage (flat lay) based on the provided reference interior image. 
    
    INSTRUCTIONS:
    1. Analyze the style, shapes, colors, and textures from the Reference Image.
    2. Create a flat-lay composition on a pure white background.
    3. The collage must feature the individual furniture pieces found in the image, ensuring they look exactly like the ones in the reference (same shape, same fabric, same style).
    4. Items to include: ${itemDescriptions}.
    5. Arrangement: Artistically arranged, isolated items, organized aesthetic.
    6. Do NOT generate a room view. Generate a collage/board of isolated items.
    
    Style: High-end design presentation, photorealistic, studio lighting.`;

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: referenceImage.split(',')[1] || referenceImage,
            },
          },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "1K"
        }
      }
    });

    let base64Result = "";
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        base64Result = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }

    if (!base64Result) throw new Error("No moodboard generated.");
    return base64Result;
  }
}
