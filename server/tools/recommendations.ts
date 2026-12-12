// used by both the prompt and the tool schema
export const MIN_RECOMMENDATIONS = 4;
export const MAX_RECOMMENDATIONS = 6;

export const recommendationsTool = {
  name: "movie_recommendations",
  description: "Provide movie recommendations based on user's taste",
  input_schema: {
    type: "object" as const,
    properties: {
      introText: {
        type: "string",
        description:
          "A welcoming introduction text that summarizes the user's interests or preferences (NOT specific movie titles they mentioned) and states how many recommendations are being provided. Example: 'Based on your interest in [themes/genres/mood], here are {number} movie recommendations for you:'",
      },
      recommendations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description:
                "Original international title (usually English). Do NOT use translated/localized titles.",
            },
            year: { type: "number" },
            reason: { type: "string" },
            matchPercentage: {
              type: "number",
              description:
                "Match percentage (86 - 100), at least one or two should be 90%+, should not include matches less than 85%",
            },
          },
          required: ["title", "year", "reason", "matchPercentage"],
        },
        minItems: MIN_RECOMMENDATIONS,
        maxItems: MAX_RECOMMENDATIONS,
      },
    },
    required: ["recommendations", "introText"],
  },
};
