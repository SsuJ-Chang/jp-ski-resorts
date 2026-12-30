import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { regionKeys } from './data/regions'
import { skiAreaKeys } from './data/skiAreaKeys'
import { resortTags } from './data/tags'

const getUrlHostname = (value: string) => {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

const matchesHostname = (value: string, domains: string[]) => {
  const hostname = getUrlHostname(value)

  return domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
}

// Content URLs are rendered as links. Restrict them to web protocols so a
// content edit cannot introduce javascript:, data:, or other executable URLs.
const httpUrl = z.url().refine(
  (value) => {
    const protocol = new URL(value).protocol
    return protocol === 'http:' || protocol === 'https:'
  },
  { message: 'URL must use http or https.' },
)

const socialLinkDomains = [
  'facebook.com',
  'fb.com',
  'instagram.com',
  'threads.net',
  'x.com',
  'twitter.com',
  'youtube.com',
  'youtu.be',
]

const socialUrlSchema = (domains: string[], label: string) =>
  httpUrl.refine((value) => matchesHostname(value, domains), {
    message: `${label} link must use an official ${label} domain.`,
  })

const linkSchema = z.object({
  official: httpUrl
    .refine((value) => !matchesHostname(value, socialLinkDomains), {
      message: 'Official website must not use a social media domain.',
    })
    .optional(),
  facebook: socialUrlSchema(['facebook.com', 'fb.com'], 'Facebook').optional(),
  instagram: socialUrlSchema(['instagram.com'], 'Instagram').optional(),
  threads: socialUrlSchema(['threads.net'], 'Threads').optional(),
  xTwitter: socialUrlSchema(['x.com', 'twitter.com'], 'X/Twitter').optional(),
  youtube: socialUrlSchema(['youtube.com', 'youtu.be'], 'YouTube').optional(),
  googleMaps: httpUrl.optional(),
  trailMapPage: httpUrl.optional(),
  trailMapPdf: httpUrl.optional(),
  weather: httpUrl.optional(),
  snowReport: httpUrl.optional(),
  liftStatus: httpUrl.optional(),
  ticket: httpUrl.optional(),
  access: httpUrl.optional(),
})

const namedLinkSchema = z.object({
  title: z.string(),
  url: httpUrl,
  note: z.string().optional(),
})

const trailMapSchema = z.object({
  label: z.string(),
  language: z.string(),
  season: z.string().optional(),
  url: httpUrl,
  sourceLabel: z.string().optional(),
})

const ticketPlanSchema = z.object({
  name: z.string(),
  priceLines: z.array(z.string()).min(1),
  note: z.string().optional(),
})

const textOrNumberSchema = z.union([z.string(), z.number()])

const snowWeatherSchema = z.object({
  title: z.string(),
  provider: z.string().optional(),
  url: httpUrl,
  snowDepth: z.string().optional(),
  updatedAt: z.string().optional(),
  forecast: z
    .array(
      z.object({
        date: z.string(),
        weather: z.string(),
        low: textOrNumberSchema,
        high: textOrNumberSchema,
        snowfallCm: z.number().nonnegative().optional(),
      }),
    )
    .optional(),
  note: z.string().optional(),
})

const courseDetailSchema = z.object({
  name: z.string(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'expert', 'ungroomed', 'mixed']),
  length: z.string().optional(),
  maxSlope: z.string().optional(),
  averageSlope: z.string().optional(),
  videoLinks: z.array(httpUrl).optional(),
  note: z.string().optional(),
})

const accessRouteSchema = z.object({
  label: z.string(),
  steps: z.array(z.string()).min(1),
  estimatedTime: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  note: z.string().optional(),
  links: z
    .array(
      z.object({
        label: z.string(),
        url: httpUrl,
      }),
    )
    .optional(),
})

const lodgingRecommendationSchema = namedLinkSchema.omit({ note: true }).extend({
  rjOpinion: z.string().optional(),
})

const externalContentSchema = z.object({
  blogs: z.array(namedLinkSchema).optional(),
  vlogs: z.array(namedLinkSchema).optional(),
})

const externalGuideSchema = z.object({
  title: z.string(),
  url: httpUrl,
})

const skiAreaExternalContentSchema = externalContentSchema.extend({
  websites: z.array(namedLinkSchema).optional(),
})

const resorts = defineCollection({
  loader: glob({ base: './src/content/resorts', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    id: z.string(),
    name: z.object({
      zhTw: z.string(),
      ja: z.string(),
      en: z.string().optional(),
    }),
    region: z.enum(regionKeys),
    prefecture: z.string(),
    skiArea: z.enum(skiAreaKeys).optional(),
    tags: z.array(z.enum(resortTags)).default([]),
    visibility: z
      .object({
        status: z.enum(['published', 'draft', 'hidden']).default('published'),
        note: z.string().optional(),
      })
      .default({ status: 'published' }),
    popularResortNote: z
      .object({
        zhTw: z.string().optional(),
        ja: z.string().optional(),
        en: z.string().optional(),
      })
      .optional(),
    homeRegionExample: z.boolean().optional(),
    links: linkSchema,
    contact: z
      .object({
        address: z.object({
          zhTw: z.string(),
          ja: z.string(),
          en: z.string().optional(),
          googleMaps: httpUrl,
        }),
        phone: z.string().optional(),
      })
      .optional(),
    season: z
      .object({
        label: z.string(),
        operatingPeriod: z.string().optional(),
        hours: z.string().optional(),
        nightSkiingHours: z.string().optional(),
        note: z.string().optional(),
        source: httpUrl.optional(),
      })
      .optional(),
    trailMaps: z.array(trailMapSchema).optional(),
    tickets: z
      .object({
        season: z.string().optional(),
        currency: z.string().default('JPY'),
        source: httpUrl.optional(),
        earlyBird: z
          .array(
            z.object({
              name: z.string(),
              url: httpUrl,
              deadline: z
                .string()
                .regex(/^\d{4}-\d{2}-\d{2}$/, 'deadline must use YYYY-MM-DD format'),
            }),
          )
          .optional(),
        note: z.string().optional(),
        plans: z.array(ticketPlanSchema).min(1).optional(),
      })
      .refine((tickets) => !tickets.plans || Boolean(tickets.season), {
        message: 'tickets.season is required when tickets.plans is provided',
        path: ['season'],
      })
      .refine((tickets) => !tickets.plans || Boolean(tickets.source), {
        message: 'tickets.source is required when tickets.plans is provided',
        path: ['source'],
      })
      .refine((tickets) => Boolean(tickets.plans) || Boolean(tickets.earlyBird?.length), {
        message: 'tickets must include plans or earlyBird',
        path: ['plans'],
      })
      .optional(),
    snowWeather: snowWeatherSchema.optional(),
    location: z
      .object({
        latitude: z.number(),
        longitude: z.number(),
      })
      .optional(),
    mapDisplay: z
      .object({
        showOnRegionGuide: z.boolean().optional(),
        labelPriority: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        approximatePosition: z
          .object({
            x: z.number(),
            y: z.number(),
          })
          .optional(),
      })
      .optional(),
    elevation: z
      .object({
        top: z.number().optional(),
        bottom: z.number().optional(),
      })
      .optional(),
    courses: z
      .object({
        total: z.number().optional(),
        beginnerRatio: z.number().optional(),
        intermediateRatio: z.number().optional(),
        advancedRatio: z.number().optional(),
        courseInfoPage: httpUrl.optional(),
        summary: z.string().optional(),
        details: z.array(courseDetailSchema).optional(),
      })
      .optional(),
    lifts: z
      .object({
        total: z.number().optional(),
      })
      .optional(),
    access: z
      .object({
        fromTokyo: z.array(accessRouteSchema).optional(),
        fromOsaka: z.array(accessRouteSchema).optional(),
        fromNagoya: z.array(accessRouteSchema).optional(),
        fromSapporo: z.array(accessRouteSchema).optional(),
        fromAirport: z.array(accessRouteSchema).optional(),
        publicTransit: z.array(accessRouteSchema).optional(),
        car: z
          .object({
            recommended: z.boolean(),
            snowTireRequired: z.boolean(),
            note: z.string().optional(),
          })
          .optional(),
        rjOpinion: z.string().optional(),
      })
      .optional(),
    terrainSummary: z
      .object({
        beginner: z.string().optional(),
        intermediate: z.string().optional(),
        advanced: z.string().optional(),
        snowboard: z.string().optional(),
        powder: z.string().optional(),
      })
      .optional(),
    rjOpinion: z.string().optional(),
    lodgingRecommendations: z.array(lodgingRecommendationSchema).optional(),
    externalContent: externalContentSchema.optional(),
    externalGuide: externalGuideSchema.optional(),
  }),
})

const skiAreas = defineCollection({
  loader: glob({ base: './src/content/ski-areas', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    name: z.object({
      zhTw: z.string(),
      ja: z.string(),
      en: z.string(),
    }),
    region: z.enum(regionKeys),
    prefecture: z.string(),
    baseTown: z.string().optional(),
    accessHub: z.string().optional(),
    summary: z.string(),
    rjOpinion: z.string().optional(),
    traits: z.array(z.string()).default([]),
    featuredResorts: z.array(z.string()).default([]),
    externalContent: skiAreaExternalContentSchema.optional(),
  }),
})

export const collections = { resorts, skiAreas }
