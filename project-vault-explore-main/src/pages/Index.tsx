import { useState } from "react";
import { Upload, FileImage, FileVideo, AlertCircle, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Index = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<{
    analysis: string;
    isAIGenerated: boolean;
    confidenceScore: string;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
      
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setPreview("");
    setResult(null);
  };

  const analyzeMedia = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setIsAnalyzing(true);
    setResult(null);

    try {
      // Upload file to storage
      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError, data } = await supabase.storage
        .from("media-uploads")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("media-uploads")
        .getPublicUrl(filePath);

      // Call the analyze-media function
      const { data: analysisData, error: functionError } = await supabase.functions.invoke(
        "analyze-media",
        {
          body: {
            fileUrl: publicUrl,
            fileName: file.name,
            fileType: file.type,
          },
        }
      );

      if (functionError) throw functionError;

      setResult(analysisData);
      toast.success("Analysis complete!");
    } catch (error) {
      console.error("Error analyzing media:", error);
      toast.error("Failed to analyze media. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/10">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Fake News Detection System
            </h1>
            <p className="text-xl text-muted-foreground">
              Upload images or videos to detect if they're AI-generated or real
            </p>
          </div>

          {/* Upload Card */}
          <Card className="border-2 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-6 h-6" />
                Upload Media
              </CardTitle>
              <CardDescription>
                Select an image or video file to analyze for AI generation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-8 hover:border-primary transition-colors">
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className="cursor-pointer flex flex-col items-center gap-2"
                >
                  {file ? (
                    file.type.startsWith("video") ? (
                      <FileVideo className="w-16 h-16 text-primary" />
                    ) : (
                      <FileImage className="w-16 h-16 text-primary" />
                    )
                  ) : (
                    <Upload className="w-16 h-16 text-muted-foreground" />
                  )}
                  <span className="text-lg font-medium">
                    {file ? file.name : "Click to upload"}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Supports images and videos
                  </span>
                </label>
              </div>

              {preview && (
                <div className="space-y-4">
                  <div className="relative rounded-lg overflow-hidden border">
                    {file?.type.startsWith("video") ? (
                      <video src={preview} controls className="w-full max-h-96 object-contain bg-black" />
                    ) : (
                      <img src={preview} alt="Preview" className="w-full max-h-96 object-contain bg-black" />
                    )}
                  </div>
                  <Button
                    onClick={handleRemoveFile}
                    variant="outline"
                    className="w-full"
                    type="button"
                  >
                    Remove File
                  </Button>
                </div>
              )}

              <Button
                onClick={analyzeMedia}
                disabled={!file || isAnalyzing}
                className="w-full text-lg py-6"
                size="lg"
              >
                {isAnalyzing ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                    Analyzing...
                  </>
                ) : (
                  "Analyze Media"
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Results Card */}
          {result && (
            <Card className="border-2 shadow-lg animate-in fade-in slide-in-from-bottom-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {result.isAIGenerated ? (
                    <>
                      <XCircle className="w-6 h-6 text-destructive" />
                      AI-Generated Content Detected
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-6 h-6 text-green-500" />
                      Real Content
                    </>
                  )}
                </CardTitle>
                <CardDescription>
                  Confidence: {result.confidenceScore}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert variant={result.isAIGenerated ? "destructive" : "default"}>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="whitespace-pre-wrap">
                    {result.analysis}
                  </AlertDescription>
                </Alert>

                <div className="p-4 bg-muted rounded-lg">
                  <h3 className="font-semibold mb-2">Verdict:</h3>
                  <p className="text-lg">
                    This media appears to be{" "}
                    <span className={result.isAIGenerated ? "text-destructive font-bold" : "text-green-500 font-bold"}>
                      {result.isAIGenerated ? "AI-GENERATED" : "REAL"}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Index;
