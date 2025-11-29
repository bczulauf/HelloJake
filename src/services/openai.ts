import OpenAI from 'openai';
import { createApi } from 'unsplash-js';

const COLLECTIONS_STORAGE_KEY = 'jake-talk-collections';

type CustomImage = {
  id: string;
  label: string;
  url: string;
};

type Collection = {
  id: string;
  name: string;
  images: CustomImage[];
};

const openai = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true // Note: In production, API calls should be made from a backend
});

const unsplash = createApi({
  accessKey: import.meta.env.VITE_UNSPLASH_ACCESS_KEY || '',
});

// Load custom collections from localStorage
function getCustomCollections(): Collection[] {
  try {
    const saved = localStorage.getItem(COLLECTIONS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    console.error('Failed to load custom collections:', e);
    return [];
  }
}

export type ResponseOption = {
  id: string;
  label: string;
  imageQuery: string;
};

type Message = {
  type: 'partner' | 'jake';
  content: string;
};

export async function generateResponseOptions(
  conversationHistory: Message[],
  currentQuestion: string
): Promise<ResponseOption[]> {
  try {
    // Load custom collections
    const collections = getCustomCollections();
    const collectionInfo = collections.length > 0
      ? `\n\nAvailable custom collections with labeled images (use these when appropriate):\n${collections
          .map(c => {
            const imageLabels = c.images
              .filter(img => img.label)
              .map(img => img.label)
              .join(', ');
            return `- ${c.name}: [${imageLabels || 'unlabeled images'}]`;
          })
          .join('\n')}`
      : '';

    // Build conversation context
    const conversationContext = conversationHistory
      .map(msg => `${msg.type === 'partner' ? 'Partner' : 'Jake'}: ${msg.content}`)
      .join('\n');

    const isFollowUp = !currentQuestion || currentQuestion.trim() === '';
    
    const prompt = isFollowUp 
      ? `You are helping Jake, a 7-year-old child who uses eye-tracking to communicate. He can only respond by selecting one of 4 visual options. Jake just made a statement and now needs follow-up options to continue the conversation naturally.

Conversation so far:
${conversationContext || '(No previous conversation)'}

Jake just said something and needs options to continue the conversation. Generate 4 options that:
- Help Jake naturally continue or expand on what he just said
- Ask follow-up questions or make related statements
- Are appropriate for a 7-year-old child
- Keep labels to 2-4 words maximum
- Use child-friendly vocabulary

Examples based on "I want to play outside":
- "Can you come?"
- "Right now?"
- "In the backyard"
- "With my friends"${collectionInfo}

Provide ONLY a JSON array, no other text or markdown:
[
  {"label": "short phrase", "imageQuery": "descriptive image query"},
  ...
]`
      : `You are helping Jake, a 7-year-old child who uses eye-tracking to communicate. He can only respond by selecting one of 4 visual options. Based on the conversation and question asked, suggest 4 simple, kid-appropriate responses.

Conversation so far:
${conversationContext || '(No previous conversation)'}

Current question from partner: "${currentQuestion}"${collectionInfo}

Guidelines:
- Jake is 7 years old - keep responses simple and age-appropriate
- Responses should directly answer the question
- Keep labels to 1-3 words maximum
- Use child-friendly vocabulary and concepts
- Include a mix of positive/negative responses when appropriate
- Consider common needs for a child: yes/no, emotions, basic needs (water, snack, help, rest), activities (play, read, TV)
- If a custom collection is relevant, use "USE_COLLECTION:collection_name:image_label" as the imageQuery (e.g., "USE_COLLECTION:family:Mom")
- You can see the available labels for each collection above - use those exact labels
- Keep image queries child-friendly and appropriate

Provide ONLY a JSON array, no other text or markdown:
[
  {"label": "Yes", "imageQuery": "happy child smiling"},
  {"label": "No", "imageQuery": "child shaking head"},
  {"label": "Maybe", "imageQuery": "child thinking"},
  {"label": "Later", "imageQuery": "clock time"}
]`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an AI assistant helping generate communication options for assistive technology for Jake, a 7-year-old child. Always provide kid-appropriate, simple responses in valid JSON format only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.8,
      max_tokens: 500
    });

    const responseText = completion.choices[0]?.message?.content?.trim() || '[]';
    console.log('OpenAI raw response:', responseText);
    
    // Parse the JSON response
    let options: Array<{ label: string; imageQuery: string }> = [];
    try {
      // Remove markdown code blocks if present
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      options = JSON.parse(cleanedText);
      console.log('Parsed OpenAI options:', options);
    } catch (e) {
      console.error('Failed to parse OpenAI response:', responseText);
      console.error('Parse error:', e);
      // Fallback to generic options
      options = [
        { label: 'Yes', imageQuery: 'happy person nodding yes' },
        { label: 'No', imageQuery: 'person shaking head no' },
        { label: 'Maybe', imageQuery: 'person thinking contemplating' },
        { label: 'Not sure', imageQuery: 'confused uncertain person' }
      ];
    }

    // Convert to ResponseOption format with Unsplash URLs
    return options.slice(0, 4).map((option, index) => ({
      id: (index + 1).toString(),
      label: option.label,
      imageQuery: option.imageQuery
    }));

  } catch (error) {
    console.error('Error generating response options:', error);
    
    // Fallback options if API call fails
    return [
      { id: '1', label: 'Yes', imageQuery: 'happy person smiling' },
      { id: '2', label: 'No', imageQuery: 'person saying no' },
      { id: '3', label: 'Maybe', imageQuery: 'thinking person' },
      { id: '4', label: 'Help', imageQuery: 'helping hand support' }
    ];
  }
}

export async function getUnsplashImageUrl(query: string): Promise<string> {
  // Check if this is a custom collection reference with specific image label
  if (query.startsWith('USE_COLLECTION:')) {
    const parts = query.replace('USE_COLLECTION:', '').split(':');
    const collectionName = parts[0].trim();
    const imageLabel = parts[1]?.trim();
    
    const collections = getCustomCollections();
    const collection = collections.find(c => c.name.toLowerCase() === collectionName.toLowerCase());
    
    if (collection && collection.images.length > 0) {
      // If a specific label is provided, try to find that image
      if (imageLabel) {
        const specificImage = collection.images.find(
          img => img.label.toLowerCase() === imageLabel.toLowerCase()
        );
        if (specificImage) {
          return specificImage.url;
        }
      }
      
      // Otherwise, return a random image from the collection
      const randomIndex = Math.floor(Math.random() * collection.images.length);
      return collection.images[randomIndex].url;
    }
  }

  // Try Unsplash API first if key is available
  if (import.meta.env.VITE_UNSPLASH_ACCESS_KEY) {
    try {
      const result = await unsplash.search.getPhotos({
        query,
        perPage: 1,
        orientation: 'squarish'
      });

      if (result.response && result.response.results.length > 0) {
        const photo = result.response.results[0];
        return `${photo.urls.regular}&w=400&h=400&fit=crop`;
      }
    } catch (error) {
      console.error('Unsplash API error:', error);
      // Fall through to fallback
    }
  }

  // Fallback to curated images
  // Use specific Unsplash images based on common queries
  const imageMap: Record<string, string> = {
    // Emotions
    'yes': 'https://images.unsplash.com/photo-1642425149717-2edd8f2b3c35?w=400&h=400&fit=crop',
    'happy': 'https://images.unsplash.com/photo-1642425149717-2edd8f2b3c35?w=400&h=400&fit=crop',
    'no': 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400&h=400&fit=crop',
    'sad': 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400&h=400&fit=crop',
    'tired': 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400&h=400&fit=crop',
    'maybe': 'https://images.unsplash.com/photo-1534361960057-19889db9621e?w=400&h=400&fit=crop',
    'thinking': 'https://images.unsplash.com/photo-1534361960057-19889db9621e?w=400&h=400&fit=crop',
    'excited': 'https://images.unsplash.com/photo-1534361960057-19889db9621e?w=400&h=400&fit=crop',
    'okay': 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop',
    'fine': 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop',
    'help': 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?w=400&h=400&fit=crop',
    
    // Food
    'pizza': 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=400&fit=crop',
    'salad': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=400&fit=crop',
    'burger': 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=400&fit=crop',
    'sandwich': 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&h=400&fit=crop',
    'pasta': 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400&h=400&fit=crop',
    'soup': 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=400&h=400&fit=crop',
    'fruit': 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400&h=400&fit=crop',
    'snack': 'https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=400&h=400&fit=crop',
    
    // Drinks
    'water': 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop',
    'coffee': 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400&h=400&fit=crop',
    'tea': 'https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?w=400&h=400&fit=crop',
    'juice': 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400&h=400&fit=crop',
    
    // Basic needs
    'bathroom': 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=400&h=400&fit=crop',
    'sleep': 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400&h=400&fit=crop',
    'rest': 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400&h=400&fit=crop',
    
    // Time
    'later': 'https://images.unsplash.com/photo-1501139083538-0139583c060f?w=400&h=400&fit=crop',
    'now': 'https://images.unsplash.com/photo-1495364141860-b0d03eccd065?w=400&h=400&fit=crop',
    'wait': 'https://images.unsplash.com/photo-1501139083538-0139583c060f?w=400&h=400&fit=crop',
    
    // Other
    'love': 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=400&h=400&fit=crop',
    'music': 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=400&h=400&fit=crop',
    'tv': 'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=400&h=400&fit=crop',
    'book': 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&h=400&fit=crop',
  };

  // Try to match the query to a predefined image
  const lowerQuery = query.toLowerCase();
  for (const [key, url] of Object.entries(imageMap)) {
    if (lowerQuery.includes(key)) {
      return url;
    }
  }

  // Default fallback image
  return 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop';
}

// Generate natural sentence from response option
export async function generateNaturalResponse(
  responseLabel: string,
  question: string,
  conversationHistory: Message[]
): Promise<string> {
  try {
    const conversationContext = conversationHistory
      .slice(-4) // Last 4 messages for context
      .map(msg => `${msg.type === 'partner' ? 'Partner' : 'Jake'}: ${msg.content}`)
      .join('\n');

    const prompt = `Jake is a 7-year-old child who just selected "${responseLabel}" as his response.

Question asked: "${question}"
${conversationContext ? `Recent conversation:\n${conversationContext}` : ''}

Create a natural, complete sentence that Jake would say. Make it sound like a 7-year-old speaking naturally. Keep it simple and conversational.

Examples:
- If Jake selected "Pizza" for "What do you want for dinner?", respond: "I want pizza for dinner"
- If Jake selected "Yes" for "Do you want to play?", respond: "Yes, I want to play"
- If Jake selected "Mom" for "Who do you want to talk to?", respond: "I want to talk to Mom"

Respond with ONLY the sentence, nothing else.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are helping a 7-year-old child express themselves naturally. Generate simple, age-appropriate sentences.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 100
    });

    const response = completion.choices[0]?.message?.content?.trim() || responseLabel;
    return response;
  } catch (error) {
    console.error('Error generating natural response:', error);
    return responseLabel; // Fallback to just the label
  }
}

// Convert text to speech using OpenAI TTS
export async function textToSpeech(text: string): Promise<string> {
  try {
    const response = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'onyx', // Boy-like voice
      input: text,
      speed: 1.0
    });

    // Convert response to blob URL
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    return url;
  } catch (error) {
    console.error('Error generating speech:', error);
    throw error;
  }
}
