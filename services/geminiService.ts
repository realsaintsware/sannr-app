
import { GoogleGenAI, Type } from "@google/genai";

/**
 * Robustly extracts the MIME type from a data URL or defaults to image/jpeg.
 */
const getMimeType = (dataUrl: string): string => {
  if (dataUrl?.startsWith('data:')) {
    const match = dataUrl.match(/^data:([^;]+);/);
    return match ? match[1] : 'image/jpeg';
  }
  // If it's a URL, we'll try to guess from extension or default
  if (dataUrl?.toLowerCase().endsWith('.png')) return 'image/png';
  if (dataUrl?.toLowerCase().endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};

/**
 * Converts a URL or data URL to a raw base64 string.
 * This is critical because Gemini API requires raw base64 data without the prefix.
 */
const toRawBase64 = async (input: string): Promise<string> => {
  if (!input) return "";

  // If it's already a data URL, just strip the header
  if (input.startsWith('data:')) {
    const parts = input.split(',');
    return parts.length > 1 ? parts[1] : parts[0];
  }

  // If it's an external URL (like the mock history images), we must fetch it
  if (input.startsWith('http')) {
    try {
      const response = await fetch(input);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = reader.result as string;
          const base64 = res.split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      console.error("Critical: Failed to convert image URL to base64 for API delivery.", e);
      return "";
    }
  }

  return input;
};

/**
 * Analyzes a single image for aesthetic properties.
 */
export const analyzeAesthetic = async (
  imageData: string,
  config: { face: boolean; body: boolean; vibe: boolean }
) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-3-pro-preview';
  
  const rawBase64 = await toRawBase64(imageData);
  if (!rawBase64) throw new Error("Invalid image data provided for analysis.");

  const prompt = `
    You are an elite aesthetic and lifestyle consultant. 
    Analyze this image based on the following criteria: ${Object.entries(config)
      .filter(([_, v]) => v)
      .map(([k]) => k.toUpperCase())
      .join(', ')}.
    
    Provide a professional score (0.0-10.0), a catchy short label, 
    and detailed feedback focusing on symmetry, color palette, and general presentation.
    
    Include specific metrics for: symmetry, vibe, shape, midlineAlign, eyeBalance, jawSymmetry.
    
    You must return valid JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: getMimeType(imageData),
              data: rawBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            label: { type: Type.STRING },
            feedback: { type: Type.STRING },
            attributes: {
              type: Type.OBJECT,
              properties: {
                symmetry: { type: Type.STRING },
                vibe: { type: Type.STRING },
                shape: { type: Type.STRING },
                midlineAlign: { type: Type.STRING },
                eyeBalance: { type: Type.STRING },
                jawSymmetry: { type: Type.STRING },
              },
              required: ["vibe", "shape", "symmetry", "midlineAlign", "eyeBalance", "jawSymmetry"],
            }
          },
          required: ["score", "label", "feedback", "attributes"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Gemini API");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

/**
 * Compares two images to track aesthetic drift over time.
 */
export const compareAesthetics = async (image1: string, image2: string) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-3-pro-preview';
  
  // Convert both images to raw base64. 
  // This is where the 400 INVALID_ARGUMENT often happens if one image is a URL.
  const [base64_1, base64_2] = await Promise.all([
    toRawBase64(image1),
    toRawBase64(image2)
  ]);

  if (!base64_1 || !base64_2) {
    throw new Error("One or more images could not be prepared for comparison. Ensure images are accessible.");
  }

  const prompt = `
    Analyze these two images side-by-side for 'Aesthetic Drift'. 
    The first image provided is the RECENT state. 
    The second image provided is the BASELINE (historical) state.
    
    Compare them and identify changes in the following areas:
    1. Wrinkles and skin texture
    2. Complexion and clarity
    3. Coloring and depth
    4. Facial volume/fat distribution
    
    Provide a concise summary of the overall aesthetic change.
    Return the analysis as a JSON object with these exact keys: 
    wrinkles, complexion, coloring, facialFat, summary.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { inlineData: { mimeType: getMimeType(image1), data: base64_1 } },
          { inlineData: { mimeType: getMimeType(image2), data: base64_2 } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            wrinkles: { type: Type.STRING },
            complexion: { type: Type.STRING },
            coloring: { type: Type.STRING },
            facialFat: { type: Type.STRING },
            summary: { type: Type.STRING }
          },
          required: ["wrinkles", "complexion", "coloring", "facialFat", "summary"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty comparison response from Gemini API");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Comparison Error:", error);
    throw error;
  }
};
