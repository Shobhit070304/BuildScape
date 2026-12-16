import { asyncHandler } from "../middleware/asyncHandler";
import { Review } from "../models/Review";
import { HttpError } from "../services/httpError";
import { cacheAside, invalidateReviewsCache, cacheKeys } from "../services/cache.service";

export const getGlobalReviews = asyncHandler(async (_req, res) => {
  const result = await cacheAside(
    cacheKeys.reviewsGlobal,
    async () => {
      const [reviews, aggStats] = await Promise.all([
        Review.find({ isFeatured: true })
          .populate("userId", "name username avatar githubUrl")
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
        Review.aggregate<{ total: number; avgRating: number }>([
          { $match: { isFeatured: true } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              avgRating: { $avg: "$rating" },
            },
          },
        ]),
      ]);

      const formattedReviews = reviews
        .filter((r) => r.userId != null)
        .map((r) => {
          const u = (r.userId || {}) as unknown as {
            _id?: { toString(): string } | string;
            name?: string;
            username?: string;
            avatar?: string;
            githubUrl?: string;
          };
          return {
            id: r._id.toString(),
            rating: r.rating,
            headline: r.headline || "BuildScape Builder",
            comment: r.comment,
            createdAt: r.createdAt,
            user: {
              id: u._id?.toString() || "",
              name: u.name || "Anonymous Builder",
              username: u.username || "",
              avatar: u.avatar || "",
              githubUrl: u.githubUrl || "",
            },
          };
        });

      const totalReviews = aggStats[0]?.total ?? formattedReviews.length;
      const averageRating =
        totalReviews > 0 && aggStats[0]?.avgRating !== undefined
          ? Number(aggStats[0].avgRating.toFixed(1))
          : 0;

      return {
        reviews: formattedReviews,
        stats: {
          averageRating,
          totalReviews,
        },
      };
    },
    300 // 5 minutes cache
  );

  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json(result);
});

export const getMyReview = asyncHandler(async (req, res) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new HttpError(401, "Authentication required");
  }

  const review = await Review.findOne({ userId }).lean();
  if (!review) {
    res.json({ review: null });
    return;
  }

  res.json({
    review: {
      id: review._id.toString(),
      rating: review.rating,
      headline: review.headline || "",
      comment: review.comment,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    },
  });
});

export const createOrUpdateReview = asyncHandler(async (req, res) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new HttpError(401, "Authentication required");
  }

  const { rating, headline, comment } = req.body;
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    throw new HttpError(400, "Rating must be an integer between 1 and 5");
  }

  const cleanComment = typeof comment === "string" ? comment.trim() : "";
  if (cleanComment.length < 10) {
    throw new HttpError(400, "Review comment must be at least 10 characters long");
  }
  if (cleanComment.length > 1000) {
    throw new HttpError(400, "Review comment must be 1000 characters or fewer");
  }

  const cleanHeadline = typeof headline === "string" ? headline.trim().slice(0, 100) : "";

  const savedReview = await Review.findOneAndUpdate(
    { userId },
    {
      rating: numRating,
      headline: cleanHeadline,
      comment: cleanComment,
      isFeatured: true,
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  ).populate("userId", "name username avatar githubUrl");

  if (!savedReview) {
    throw new HttpError(500, "Failed to save review");
  }

  // Invalidate Redis reviews cache
  await invalidateReviewsCache();

  const u = (savedReview.userId || {}) as unknown as {
    _id?: { toString(): string } | string;
    name?: string;
    username?: string;
    avatar?: string;
    githubUrl?: string;
  };

  res.status(200).json({
    review: {
      id: savedReview._id.toString(),
      rating: savedReview.rating,
      headline: savedReview.headline || "BuildScape Builder",
      comment: savedReview.comment,
      createdAt: savedReview.createdAt,
      user: {
        id: u._id?.toString() || userId,
        name: u.name || req.user?.name || "BuildScape Builder",
        username: u.username || "",
        avatar: u.avatar || "",
        githubUrl: u.githubUrl || "",
      },
    },
  });
});

export const deleteMyReview = asyncHandler(async (req, res) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new HttpError(401, "Authentication required");
  }

  await Review.findOneAndDelete({ userId });
  await invalidateReviewsCache();
  res.json({ success: true, message: "Review deleted successfully" });
});
