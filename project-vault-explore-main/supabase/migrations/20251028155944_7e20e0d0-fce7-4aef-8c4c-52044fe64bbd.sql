-- Create storage bucket for uploaded media
INSERT INTO storage.buckets (id, name, public)
VALUES ('media-uploads', 'media-uploads', true);

-- Create RLS policies for media uploads bucket
CREATE POLICY "Anyone can upload media"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (bucket_id = 'media-uploads');

CREATE POLICY "Anyone can view uploaded media"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'media-uploads');

-- Create table to store analysis results
CREATE TABLE public.detection_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  analysis_result TEXT NOT NULL,
  confidence_score TEXT,
  is_ai_generated BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on detection_results
ALTER TABLE public.detection_results ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read detection results
CREATE POLICY "Anyone can view detection results"
ON public.detection_results
FOR SELECT
TO public
USING (true);

-- Allow anyone to insert detection results
CREATE POLICY "Anyone can insert detection results"
ON public.detection_results
FOR INSERT
TO public
WITH CHECK (true);