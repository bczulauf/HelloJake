import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Plus, Trash2, Upload, Save, X } from 'lucide-react';
import { Link } from 'react-router-dom';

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

type Greeting = {
  id: string;
  text: string;
  category: 'friends-family' | 'new-people' | 'general';
  imageUrl?: string;
};

const STORAGE_KEY = 'jake-talk-collections';
const GREETINGS_STORAGE_KEY = 'jake-talk-greetings';

export function CustomizePage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [activeTab, setActiveTab] = useState<'collections' | 'greetings'>('collections');
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [newGreeting, setNewGreeting] = useState('');
  const [newGreetingCategory, setNewGreetingCategory] = useState<'friends-family' | 'new-people' | 'general'>('general');
  const [newGreetingImageUrl, setNewGreetingImageUrl] = useState('');
  const [editingGreeting, setEditingGreeting] = useState<Greeting | null>(null);

  // Load collections from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setCollections(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load collections:', e);
      }
    }
    
    const savedGreetings = localStorage.getItem(GREETINGS_STORAGE_KEY);
    if (savedGreetings) {
      try {
        setGreetings(JSON.parse(savedGreetings));
      } catch (e) {
        console.error('Failed to load greetings:', e);
        // Set default greetings
        const defaultGreetings: Greeting[] = [
          { id: '1', text: 'Hi!', category: 'general' },
          { id: '2', text: 'How are you?', category: 'friends-family' },
          { id: '3', text: 'Nice to meet you', category: 'new-people' },
          { id: '4', text: 'What\'s up?', category: 'friends-family' }
        ];
        setGreetings(defaultGreetings);
      }
    } else {
      // Set default greetings if none exist
      const defaultGreetings: Greeting[] = [
        { id: '1', text: 'Hi!', category: 'general' },
        { id: '2', text: 'How are you?', category: 'friends-family' },
        { id: '3', text: 'Nice to meet you', category: 'new-people' },
        { id: '4', text: 'What\'s up?', category: 'friends-family' }
      ];
      setGreetings(defaultGreetings);
    }
  }, []);

  // Save collections to localStorage
  const saveCollections = (newCollections: Collection[]) => {
    setCollections(newCollections);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newCollections));
  };

  const createCollection = () => {
    if (!newCollectionName.trim()) return;
    
    const newCollection: Collection = {
      id: Date.now().toString(),
      name: newCollectionName.trim(),
      images: []
    };
    
    saveCollections([...collections, newCollection]);
    setNewCollectionName('');
    setIsCreating(false);
    setEditingCollection(newCollection);
  };

  const deleteCollection = (id: string) => {
    saveCollections(collections.filter(c => c.id !== id));
    if (editingCollection?.id === id) {
      setEditingCollection(null);
    }
  };

  const handleImageUpload = (collectionId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const collection = collections.find(c => c.id === collectionId);
    if (!collection) return;

    // Limit to 4 images per collection
    if (collection.images.length >= 4) {
      alert('Maximum 4 images per collection');
      return;
    }

    Array.from(files).slice(0, 4 - collection.images.length).forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = e.target?.result as string;
        const newImage: CustomImage = {
          id: `${Date.now()}-${Math.random()}`,
          label: '',
          url
        };

        const updatedCollections = collections.map(c => {
          if (c.id === collectionId) {
            return { ...c, images: [...c.images, newImage] };
          }
          return c;
        });
        
        saveCollections(updatedCollections);
        
        // Update editing collection
        if (editingCollection?.id === collectionId) {
          setEditingCollection(updatedCollections.find(c => c.id === collectionId) || null);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const updateImageLabel = (collectionId: string, imageId: string, label: string) => {
    const updatedCollections = collections.map(c => {
      if (c.id === collectionId) {
        return {
          ...c,
          images: c.images.map(img => 
            img.id === imageId ? { ...img, label } : img
          )
        };
      }
      return c;
    });
    
    saveCollections(updatedCollections);
    
    if (editingCollection?.id === collectionId) {
      setEditingCollection(updatedCollections.find(c => c.id === collectionId) || null);
    }
  };

  const deleteImage = (collectionId: string, imageId: string) => {
    const updatedCollections = collections.map(c => {
      if (c.id === collectionId) {
        return {
          ...c,
          images: c.images.filter(img => img.id !== imageId)
        };
      }
      return c;
    });
    
    saveCollections(updatedCollections);
    
    if (editingCollection?.id === collectionId) {
      setEditingCollection(updatedCollections.find(c => c.id === collectionId) || null);
    }
  };

  const saveGreetings = (newGreetings: Greeting[]) => {
    setGreetings(newGreetings);
    localStorage.setItem(GREETINGS_STORAGE_KEY, JSON.stringify(newGreetings));
  };

  const addGreeting = () => {
    if (!newGreeting.trim()) return;
    
    const greeting: Greeting = {
      id: Date.now().toString(),
      text: newGreeting.trim(),
      category: newGreetingCategory,
      imageUrl: newGreetingImageUrl.trim() || undefined
    };
    
    saveGreetings([...greetings, greeting]);
    setNewGreeting('');
    setNewGreetingCategory('general');
    setNewGreetingImageUrl('');
  };

  const updateGreeting = () => {
    if (!editingGreeting || !editingGreeting.text.trim()) return;
    
    const updatedGreetings = greetings.map(g => 
      g.id === editingGreeting.id ? editingGreeting : g
    );
    
    saveGreetings(updatedGreetings);
    setEditingGreeting(null);
  };

  const cancelEdit = () => {
    setEditingGreeting(null);
  };

  const deleteGreeting = (id: string) => {
    saveGreetings(greetings.filter(g => g.id !== id));
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="relative z-40 px-6 pt-6 pb-4 bg-white/50 backdrop-blur-sm border-b border-white/20">
        <div className="flex items-center justify-between mb-4">
          <Link
            to="/"
            className="flex items-center gap-2 px-5 py-3 rounded-full bg-white text-gray-700 font-medium shadow-lg hover:shadow-xl transition-all"
          >
            <Home className="w-5 h-5" />
            Back to App
          </Link>

          <h1 className="text-3xl font-bold text-gray-800">
            Customize
          </h1>

          <div className="w-32" /> {/* Spacer for centering */}
        </div>
        
        {/* Tab Navigation */}
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => setActiveTab('greetings')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              activeTab === 'greetings'
                ? 'bg-blue-500 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            Greetings
          </button>
          <button
            onClick={() => setActiveTab('collections')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              activeTab === 'collections'
                ? 'bg-blue-500 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            Image Collections
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex">
        {activeTab === 'greetings' ? (
          /* Greetings Tab */
          <div className="flex-1 overflow-y-auto p-8">
            <div className="max-w-4xl mx-auto">
              <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-4">Add New Greeting</h2>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Category
                    </label>
                    <select
                      value={newGreetingCategory}
                      onChange={(e) => setNewGreetingCategory(e.target.value as any)}
                      className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none"
                    >
                      <option value="general">General</option>
                      <option value="friends-family">Friends & Family</option>
                      <option value="new-people">New People</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Greeting Text
                    </label>
                    <input
                      type="text"
                      value={newGreeting}
                      onChange={(e) => setNewGreeting(e.target.value)}
                      placeholder="e.g., Hi! How are you?"
                      className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Image URL (optional)
                    </label>
                    <input
                      type="text"
                      value={newGreetingImageUrl}
                      onChange={(e) => setNewGreetingImageUrl(e.target.value)}
                      placeholder="e.g., https://images.unsplash.com/..."
                      className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none"
                    />
                  </div>
                  
                  <button
                    onClick={addGreeting}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-500 text-white font-medium hover:bg-blue-600 transition-all shadow-lg"
                  >
                    <Plus className="w-5 h-5" />
                    Add Greeting
                  </button>
                </div>
              </div>

              {/* Greeting Lists by Category */}
              {['general', 'friends-family', 'new-people'].map(category => {
                const categoryGreetings = greetings.filter(g => g.category === category);
                const categoryName = category === 'friends-family' ? 'Friends & Family' : 
                                    category === 'new-people' ? 'New People' : 'General';
                
                return (
                  <div key={category} className="bg-white rounded-2xl shadow-xl p-8 mb-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-4">{categoryName}</h3>
                    
                    {categoryGreetings.length === 0 ? (
                      <p className="text-gray-500 text-center py-4">No greetings in this category yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {categoryGreetings.map(greeting => (
                          <motion.div
                            key={greeting.id}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white rounded-lg shadow-lg overflow-hidden group hover:shadow-xl transition-all"
                          >
                            {editingGreeting?.id === greeting.id ? (
                              /* Edit Mode */
                              <div className="p-4 space-y-3">
                                <input
                                  type="text"
                                  value={editingGreeting.text}
                                  onChange={(e) => setEditingGreeting({ ...editingGreeting, text: e.target.value })}
                                  className="w-full px-3 py-2 rounded-lg border-2 border-blue-300 focus:border-blue-500 outline-none"
                                  placeholder="Greeting text"
                                />
                                <input
                                  type="text"
                                  value={editingGreeting.imageUrl || ''}
                                  onChange={(e) => setEditingGreeting({ ...editingGreeting, imageUrl: e.target.value || undefined })}
                                  className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none"
                                  placeholder="Image URL (optional)"
                                />
                                <select
                                  value={editingGreeting.category}
                                  onChange={(e) => setEditingGreeting({ ...editingGreeting, category: e.target.value as any })}
                                  className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none"
                                >
                                  <option value="general">General</option>
                                  <option value="friends-family">Friends & Family</option>
                                  <option value="new-people">New People</option>
                                </select>
                                <div className="flex gap-2">
                                  <button
                                    onClick={updateGreeting}
                                    className="flex-1 px-4 py-2 rounded-lg bg-green-500 text-white font-medium hover:bg-green-600 transition-all flex items-center justify-center gap-2"
                                  >
                                    <Save className="w-4 h-4" />
                                    Save
                                  </button>
                                  <button
                                    onClick={cancelEdit}
                                    className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-all"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              /* View Mode */
                              <>
                                {greeting.imageUrl && (
                                  <div className="aspect-video w-full overflow-hidden bg-gray-100">
                                    <img
                                      src={greeting.imageUrl}
                                      alt={greeting.text}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                <div className="p-4 flex items-center justify-between">
                                  <span className="text-gray-800 font-medium flex-1">{greeting.text}</span>
                                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                    <button
                                      onClick={() => setEditingGreeting(greeting)}
                                      className="p-2 rounded-lg hover:bg-blue-100 text-blue-500 transition-all"
                                      title="Edit greeting"
                                    >
                                      <Save className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => deleteGreeting(greeting.id)}
                                      className="p-2 rounded-lg hover:bg-red-100 text-red-500 transition-all"
                                      title="Delete greeting"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Collections Tab */
          <>
        {/* Collections List */}
        <div className="w-80 bg-white/60 backdrop-blur-sm border-r border-white/20 p-6 overflow-y-auto">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-800 mb-3">Collections</h2>
            
            {isCreating ? (
              <div className="bg-white rounded-lg p-4 shadow-lg mb-3">
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createCollection()}
                  placeholder="Collection name..."
                  className="w-full px-3 py-2 rounded-lg border-2 border-blue-300 focus:border-blue-500 outline-none mb-2"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={createCollection}
                    className="flex-1 px-3 py-2 rounded-lg bg-blue-500 text-white font-medium hover:bg-blue-600 transition-all"
                  >
                    Create
                  </button>
                  <button
                    onClick={() => {
                      setIsCreating(false);
                      setNewCollectionName('');
                    }}
                    className="px-3 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-500 text-white font-medium hover:bg-blue-600 transition-all shadow-lg mb-3"
              >
                <Plus className="w-5 h-5" />
                New Collection
              </button>
            )}
          </div>

          <div className="space-y-2">
            {collections.map(collection => (
              <motion.div
                key={collection.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`bg-white rounded-lg p-4 shadow cursor-pointer transition-all ${
                  editingCollection?.id === collection.id
                    ? 'ring-2 ring-blue-500 shadow-lg'
                    : 'hover:shadow-md'
                }`}
                onClick={() => setEditingCollection(collection)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-800">{collection.name}</h3>
                    <p className="text-sm text-gray-500">
                      {collection.images.length} / 4 images
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete "${collection.name}"?`)) {
                        deleteCollection(collection.id);
                      }
                    }}
                    className="p-2 rounded-lg hover:bg-red-100 text-red-500 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>

          {collections.length === 0 && !isCreating && (
            <div className="text-center text-gray-500 mt-8">
              <p className="text-sm">No collections yet.</p>
              <p className="text-sm">Create one to get started!</p>
            </div>
          )}
        </div>

        {/* Editor Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {editingCollection ? (
              <motion.div
                key={editingCollection.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="max-w-4xl mx-auto"
              >
                <div className="bg-white rounded-2xl shadow-xl p-8">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6">
                    {editingCollection.name}
                  </h2>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    {editingCollection.images.map((image, index) => (
                      <motion.div
                        key={image.id}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.1 }}
                        className="relative bg-gray-50 rounded-xl overflow-hidden shadow-lg group"
                      >
                        <img
                          src={image.url}
                          alt={image.label || 'Custom image'}
                          className="w-full aspect-square object-cover"
                        />
                        
                        <div className="p-3">
                          <input
                            type="text"
                            value={image.label}
                            onChange={(e) => updateImageLabel(editingCollection.id, image.id, e.target.value)}
                            placeholder="Label..."
                            className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 outline-none text-sm"
                          />
                        </div>

                        <button
                          onClick={() => deleteImage(editingCollection.id, image.id)}
                          className="absolute top-2 right-2 p-2 rounded-lg bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-all hover:bg-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </motion.div>
                    ))}

                    {/* Upload button */}
                    {editingCollection.images.length < 4 && (
                      <label className="relative bg-gray-100 rounded-xl border-2 border-dashed border-gray-300 hover:border-blue-400 transition-all cursor-pointer aspect-square flex flex-col items-center justify-center group">
                        <Upload className="w-12 h-12 text-gray-400 group-hover:text-blue-500 transition-all mb-2" />
                        <span className="text-sm text-gray-500 group-hover:text-blue-600 font-medium">
                          Upload Image
                        </span>
                        <span className="text-xs text-gray-400 mt-1">
                          {4 - editingCollection.images.length} remaining
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => handleImageUpload(editingCollection.id, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                    <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                      <Save className="w-4 h-4" />
                      Auto-saved
                    </h3>
                    <p className="text-sm text-blue-700">
                      OpenAI will use these images when generating responses related to "{editingCollection.name}". 
                      Make sure to add descriptive labels to each image.
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-center h-full"
              >
                <div className="text-center text-gray-400">
                  <Plus className="w-16 h-16 mx-auto mb-4" />
                  <p className="text-lg">Select or create a collection to begin</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
