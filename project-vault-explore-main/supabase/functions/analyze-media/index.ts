import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fileUrl, fileName, fileType } = await req.json();
    console.log("Analyzing media:", { fileUrl, fileName, fileType });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Analyze the media using Lovable AI with vision capabilities
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: "You are an elite AI-generated content detection specialist with expertise in computer vision, digital forensics, and deep learning artifacts. Your analysis must be thorough, methodical, and highly accurate.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Perform a comprehensive forensic analysis of this media to determine if it is AI-GENERATED or REAL. Examine the following aspects meticulously:

**FACIAL ANALYSIS (if applicable):**
- Eye symmetry, pupil alignment, and reflections
- Teeth structure, spacing, and naturalness
- Skin texture consistency, pore patterns, and micro-details
- Hair strand physics, roots, and individual strand separation
- Facial proportions and anatomical correctness
- Expression authenticity and muscle movement patterns

**ARTIFACT DETECTION:**
- Neural network artifacts (grid patterns, warping, blending errors)
- Compression artifacts vs. generation artifacts
- Edge bleeding, ghosting, or doubling
- Unnatural smoothness or excessive sharpness
- Color banding or gradient inconsistencies

**LIGHTING & PHYSICS:**
- Light source consistency and shadow direction
- Reflections and specular highlights accuracy
- Subsurface scattering on skin/materials
- Ambient occlusion in crevices and corners
- Global illumination coherence

**TEXTURE & DETAIL:**
- Fabric weave patterns and material physics
- Background element coherence and perspective
- Fine details like text readability, logos, small objects
- Natural vs. synthetic noise patterns
- Depth of field and bokeh quality

**METADATA INDICATORS:**
- Image quality and resolution patterns
- Color space and bit depth characteristics
- Noise patterns typical of camera sensors vs. AI

Provide your analysis in this EXACT format:

**Verdict:** [AI-GENERATED or REAL]

**Confidence Score:** [X]%

**Key Indicators:**
1. [Most significant indicator with specific details]
2. [Second indicator with evidence]
3. [Third indicator with evidence]
4. [Additional indicators as needed]

**Technical Analysis:**
[Detailed explanation of your findings, including specific areas of the image you examined and why they led to your conclusion]

Be extremely thorough and precise. False positives are serious - if you're uncertain, explain why and lower your confidence score accordingly.`,
              },
              {
                type: "image_url",
                image_url: {
                  url: fileUrl,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const analysisResult = data.choices[0].message.content;
    console.log("Analysis complete:", analysisResult);

    // Parse the result to determine if it's AI-generated
    const isAIGenerated = analysisResult.toLowerCase().includes("ai-generated") || 
                          analysisResult.toLowerCase().includes("artificial") ||
                          analysisResult.toLowerCase().includes("generated");

    // Extract confidence score if mentioned
    const confidenceMatch = analysisResult.match(/(\d+)%/);
    const confidenceScore = confidenceMatch ? confidenceMatch[1] + "%" : "N/A";

    // Store the result in the database
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { error: dbError } = await supabase.from("detection_results").insert({
      file_name: fileName,
      file_url: fileUrl,
      file_type: fileType,
      analysis_result: analysisResult,
      confidence_score: confidenceScore,
      is_ai_generated: isAIGenerated,
    });

    if (dbError) {
      console.error("Database error:", dbError);
    }

    return new Response(
      JSON.stringify({
        analysis: analysisResult,
        isAIGenerated,
        confidenceScore,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in analyze-media function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
