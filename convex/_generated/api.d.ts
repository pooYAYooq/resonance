/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accountProvisioning from "../accountProvisioning.js";
import type * as analytics from "../analytics.js";
import type * as auth from "../auth.js";
import type * as avatarSource from "../avatarSource.js";
import type * as avatarUpload from "../avatarUpload.js";
import type * as avatars from "../avatars.js";
import type * as bookmarks from "../bookmarks.js";
import type * as commentOrder from "../commentOrder.js";
import type * as comments from "../comments.js";
import type * as crons from "../crons.js";
import type * as discover from "../discover.js";
import type * as discoverProjection from "../discoverProjection.js";
import type * as feed from "../feed.js";
import type * as follows from "../follows.js";
import type * as guestUploads from "../guestUploads.js";
import type * as guests from "../guests.js";
import type * as http from "../http.js";
import type * as likes from "../likes.js";
import type * as migrations from "../migrations.js";
import type * as notificationEvents from "../notificationEvents.js";
import type * as notifications from "../notifications.js";
import type * as pendingPostEdits from "../pendingPostEdits.js";
import type * as pendingUploads from "../pendingUploads.js";
import type * as postDeletion from "../postDeletion.js";
import type * as postLifecycle from "../postLifecycle.js";
import type * as postSummary from "../postSummary.js";
import type * as posts from "../posts.js";
import type * as profileModel from "../profileModel.js";
import type * as profilePostCount from "../profilePostCount.js";
import type * as profiles from "../profiles.js";
import type * as rateLimiter from "../rateLimiter.js";
import type * as sessionMediaClaims from "../sessionMediaClaims.js";
import type * as stats from "../stats.js";
import type * as testUtils_storage from "../testUtils/storage.js";
import type * as usernameModel from "../usernameModel.js";
import type * as usernames from "../usernames.js";
import type * as users from "../users.js";
import type * as welcome from "../welcome.js";
import type * as writeAttempts from "../writeAttempts.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accountProvisioning: typeof accountProvisioning;
  analytics: typeof analytics;
  auth: typeof auth;
  avatarSource: typeof avatarSource;
  avatarUpload: typeof avatarUpload;
  avatars: typeof avatars;
  bookmarks: typeof bookmarks;
  commentOrder: typeof commentOrder;
  comments: typeof comments;
  crons: typeof crons;
  discover: typeof discover;
  discoverProjection: typeof discoverProjection;
  feed: typeof feed;
  follows: typeof follows;
  guestUploads: typeof guestUploads;
  guests: typeof guests;
  http: typeof http;
  likes: typeof likes;
  migrations: typeof migrations;
  notificationEvents: typeof notificationEvents;
  notifications: typeof notifications;
  pendingPostEdits: typeof pendingPostEdits;
  pendingUploads: typeof pendingUploads;
  postDeletion: typeof postDeletion;
  postLifecycle: typeof postLifecycle;
  postSummary: typeof postSummary;
  posts: typeof posts;
  profileModel: typeof profileModel;
  profilePostCount: typeof profilePostCount;
  profiles: typeof profiles;
  rateLimiter: typeof rateLimiter;
  sessionMediaClaims: typeof sessionMediaClaims;
  stats: typeof stats;
  "testUtils/storage": typeof testUtils_storage;
  usernameModel: typeof usernameModel;
  usernames: typeof usernames;
  users: typeof users;
  welcome: typeof welcome;
  writeAttempts: typeof writeAttempts;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
