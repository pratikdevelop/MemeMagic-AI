import { GoogleGenAI, Type } from "@google/genai";
import { MemeIdea } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateMagicCaptions(
  imageBase64: string, 
  preferredHumorStyle: string = "Sarcastic", 
  historyContext: string = ""
): Promise<MemeIdea[]> {
  try {
    // Extract mime type and base64 data
    const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const base64Data = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: `Analyze this image and provide 5 funny, relevant meme ideas. 
              
              ADAPT HUMOR BASED ON:
              - Preferred Style: ${preferredHumorStyle}
              - User's Past Memes (for context): ${historyContext || "No history yet"}
              
              For each idea, provide:
              1. A top text (can be empty).
              2. A bottom text (can be empty).
              3. A suggested meme format (e.g., "Classic", "POV", "Expectation vs Reality", "Drake style", "Modern Commentary", "Conversation", "Story").
              4. A recommended layout style: either "classic" (text overlay) or "modern" (white box above image).
              
              Return the result as a JSON object with an "ideas" key containing the array of meme ideas.`,
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data,
              },
            },
          ],
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ideas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topText: { type: Type.STRING },
                  bottomText: { type: Type.STRING },
                  format: { type: Type.STRING },
                  style: { type: Type.STRING },
                },
                required: ["topText", "bottomText", "format", "style"],
              },
            },
          },
          required: ["ideas"],
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    
    const result = JSON.parse(text);
    return result.ideas || [];
  } catch (error) {
    console.error("Error generating captions:", error);
    return [
      { topText: "When the AI fails", bottomText: "but you still try", format: "Classic", style: "classic" },
      { topText: "Is this a meme?", bottomText: "", format: "POV", style: "modern" },
      { topText: "TOP TEXT", bottomText: "BOTTOM TEXT", format: "Classic", style: "classic" },
      { topText: "Me trying to generate captions", bottomText: "The AI failing", format: "Expectation vs Reality", style: "modern" },
      { topText: "Error 404: Humor not found", bottomText: "", format: "Modern Commentary", style: "modern" }
    ];
  }
}

export async function convertVoiceTextToMemeCaptions(
  transcript: string,
  imageBase64: string | null = null,
  preferredHumorStyle: string = "Sarcastic",
  historyContext: string = ""
): Promise<MemeIdea[]> {
  try {
    const parts: any[] = [
      {
        text: `The user spoke into the microphone and said: "${transcript}".
        
        Analyze what was said and turn it into 4 funny, punchy meme caption ideas.
        
        ADAPT HUMOR BASED ON:
        - Preferred Style: ${preferredHumorStyle}
        - User's Past Memes (for context): ${historyContext || "No history yet"}
        
        For each idea:
        1. Create a top text and bottom text that captures the hilarious essence of their spoken words.
        2. Detect the emotional tone (e.g., "Dramatic", "Sarcastic", "Relatable", "Rage", "Confused", "Hyped").
        3. Recommend format ("Classic", "POV", "Expectation vs Reality", "Modern Commentary", "Me vs Myself", "Dialogue")
        4. Recommend style ("classic" or "modern").
        
        Return the result as a JSON object with an "ideas" key containing the array of meme ideas.`,
      },
    ];

    if (imageBase64) {
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
      const base64Data = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
      parts.push({
        inlineData: {
          mimeType: mimeType,
          data: base64Data,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ideas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topText: { type: Type.STRING },
                  bottomText: { type: Type.STRING },
                  format: { type: Type.STRING },
                  style: { type: Type.STRING },
                  detectedTone: { type: Type.STRING },
                },
                required: ["topText", "bottomText", "format", "style", "detectedTone"],
              },
            },
          },
          required: ["ideas"],
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    const result = JSON.parse(text);
    return result.ideas || [];
  } catch (error) {
    console.error("Error converting voice text to meme:", error);
    return [
      { topText: transcript.toUpperCase(), bottomText: "AND I TOOK THAT PERSONALLY", format: "POV", style: "classic", detectedTone: "Sarcastic" },
      { topText: "ME SAYING:", bottomText: `"${transcript}"`, format: "Classic", style: "modern", detectedTone: "Relatable" }
    ];
  }
}

export async function generateVoiceMeme(
  imageBase64: string, 
  audioBase64: string, 
  preferredHumorStyle: string = "Sarcastic", 
  historyContext: string = ""
): Promise<MemeIdea[]> {
  try {
    const imageMimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z]+);base64,/);
    const imageMimeType = imageMimeMatch ? imageMimeMatch[1] : "image/jpeg";
    const imageData = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

    const audioMimeMatch = audioBase64.match(/^data:(audio\/[a-zA-Z0-9]+);base64,/);
    const audioMimeType = audioMimeMatch ? audioMimeMatch[1] : "audio/webm";
    const audioData = audioBase64.includes(",") ? audioBase64.split(",")[1] : audioBase64;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: `Analyze this image and the provided audio. 
              The audio contains a user speaking. 
              
              ADAPT HUMOR BASED ON:
              - Preferred Style: ${preferredHumorStyle}
              - User's Past Memes (for context): ${historyContext || "No history yet"}
              
              1. Transcribe the speech.
              2. Detect the emotional tone (e.g., excited, angry, dramatic, sarcastic, happy, awkward, etc.).
              3. Convert the speech into 3 funny meme captions that match the detected tone, the image context, and the user's preferred humor style.
              
              For each idea, provide:
              1. A top text (can be empty).
              2. A bottom text (can be empty).
              3. A suggested meme format (e.g., "Classic", "POV", "Expectation vs Reality", "Drake style", "Modern Commentary", "Conversation", "Story").
              4. A recommended layout style: either "classic" (text overlay) or "modern" (white box above image).
              5. The detected emotional tone (e.g., "Sarcastic", "Angry", "Excited").
              
              Return the result as a JSON object with an "ideas" key containing the array of meme ideas.`,
            },
            {
              inlineData: {
                mimeType: imageMimeType,
                data: imageData,
              },
            },
            {
              inlineData: {
                mimeType: audioMimeType,
                data: audioData,
              },
            },
          ],
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ideas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topText: { type: Type.STRING },
                  bottomText: { type: Type.STRING },
                  format: { type: Type.STRING },
                  style: { type: Type.STRING },
                  detectedTone: { type: Type.STRING },
                },
                required: ["topText", "bottomText", "format", "style", "detectedTone"],
              },
            },
          },
          required: ["ideas"],
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    
    const result = JSON.parse(text);
    return result.ideas || [];
  } catch (error) {
    console.error("Error generating voice meme:", error);
    return [
      { topText: "When the AI can't hear you", bottomText: "but still tries to be funny", format: "Classic", style: "classic" }
    ];
  }
}

export async function rewriteCaption(text: string, style: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Rewrite the following text in a "${style}" style for a meme. Keep it short and punchy.
      Text: "${text}"
      
      Return ONLY the rewritten text.`,
    });
    return response.text?.trim() || text;
  } catch (error) {
    console.error("Error rewriting caption:", error);
    return text;
  }
}

export async function editMemeImage(imageBase64: string, prompt: string): Promise<string | null> {
  try {
    const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const base64Data = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Error editing image:", error);
    return null;
  }
}

export async function makeItViral(
  imageBase64: string, 
  currentTopText: string, 
  currentBottomText: string
): Promise<{ topText: string; bottomText: string; hashtags: string[]; explanation: string }> {
  try {
    const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const base64Data = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: `Analyze this meme (image + current captions: "${currentTopText}" / "${currentBottomText}"). 
              Your goal is to "Make It Viral" by:
              1. Improving the captions to be more punchy, relatable, and trendy.
              2. Suggesting 5 viral hashtags.
              3. Explaining why these changes make it more likely to go viral.
              
              Return a JSON object with keys: "topText", "bottomText", "hashtags" (array), and "explanation".`,
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data,
              },
            },
          ],
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topText: { type: Type.STRING },
            bottomText: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            explanation: { type: Type.STRING },
          },
          required: ["topText", "bottomText", "hashtags", "explanation"],
        },
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error making it viral:", error);
    return {
      topText: currentTopText,
      bottomText: currentBottomText,
      hashtags: ["#meme", "#viral"],
      explanation: "AI was too busy laughing at your meme to improve it."
    };
  }
}
