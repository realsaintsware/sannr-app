/**
 * Service for interacting with the Saintsware evaluation API.
 */

const API_ENDPOINT = 'https://saintsware.com/api/evaluate';
const API_COMPARE_ENDPOINT = 'https://saintsware.com/api/compare';

/**
 * Converts a URL or data URL to a raw base64 string.
 */
const toRawBase64 = async (input: string): Promise<string> => {
  if (!input) return "";

  if (input.startsWith('data:')) {
    const parts = input.split(',');
    return parts.length > 1 ? parts[1] : parts[0];
  }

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

export const evaluateAesthetic = async (base64Image: string, swToken: string, deviceId?: string) => {
  console.log("SaintsServices: Initiating evaluation request...");

  if (!swToken) {
    throw new Error("Authorization token (swToken) is required");
  }

  const imageData = base64Image.startsWith('data:')
    ? base64Image
    : `data:image/jpeg;base64,${base64Image}`;

  const payload = {
    imageData: imageData,
    selectedGender: "male",
    deviceUuid: deviceId || "unknown"
  };

  try {
    console.log("SaintsServices: POST to", API_ENDPOINT);
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${swToken}`,
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    let data;
    
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error("SaintsServices: Failed to parse initial response JSON", responseText);
      throw new Error(`Invalid JSON response from server: ${responseText.substring(0, 100)}`);
    }

    if (!response.ok) {
      if (data && data.raw) {
        console.warn("SaintsServices: Server returned 500 but provided 'raw' data. Attempting recovery...");
        try {
          const recoveredData = JSON.parse(data.raw);
          console.log("SaintsServices: Successfully recovered data from raw field.");
          return recoveredData;
        } catch (recoveryError) {
          console.error("SaintsServices: Recovery failed, 'raw' field was not valid JSON.");
        }
      }
      
      console.error(`SaintsServices: API Failure - Status: ${response.status}`, data);
      throw new Error(data.error || `API Request Failed: ${response.status}`);
    }

    console.log("SaintsServices: Analysis received successfully", data);
    return data;
  } catch (error) {
    console.error("SaintsServices: Network or API Error:", error);
    throw error;
  }
};

/**
 * Compares two images to track aesthetic drift over time.
 */
export const compareAesthetics = async (image1: string, image2: string, swToken: string) => {
  if (!swToken) {
    throw new Error("Authorization token (swToken) is required");
  }

  const [base64_1, base64_2] = await Promise.all([
    toRawBase64(image1),
    toRawBase64(image2)
  ]);

  if (!base64_1 || !base64_2) {
    throw new Error("One or more images could not be prepared for comparison. Ensure images are accessible.");
  }

  const payload = {
    image1Data: base64_1,
    image2Data: base64_2
  };

  try {
    console.log("SaintsServices: POST to", API_COMPARE_ENDPOINT);
    const response = await fetch(API_COMPARE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${swToken}`,
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`SaintsServices: API Failure - Status: ${response.status}`, errorText);
      throw new Error(`API Request Failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log("SaintsServices: Analysis received successfully", data);
    return data;
  } catch (error) {
    console.error("SaintsServices: Network or API Error:", error);
    throw error;
  }
};