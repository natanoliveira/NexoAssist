CREATE SCHEMA IF NOT EXISTS "assist";
--> statement-breakpoint
CREATE TYPE "assist"."confidence_source" AS ENUM('model', 'rule', 'mixed');--> statement-breakpoint
CREATE TYPE "assist"."conversation_status" AS ENUM('agent', 'waiting_analyst', 'with_analyst', 'closed');--> statement-breakpoint
CREATE TYPE "assist"."draft_kind" AS ENUM('create', 'update', 'reopen');--> statement-breakpoint
CREATE TYPE "assist"."draft_status" AS ENUM('pending', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TYPE "assist"."message_role" AS ENUM('user', 'agent', 'analyst', 'system');--> statement-breakpoint
CREATE TYPE "assist"."support_level" AS ENUM('N1', 'N2');--> statement-breakpoint
CREATE TABLE "assist"."conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" text NOT NULL,
	"employee_name" text NOT NULL,
	"employee_department" text NOT NULL,
	"status" "assist"."conversation_status" DEFAULT 'agent' NOT NULL,
	"analyst_id" text,
	"analyst_name" text,
	"support_level" "assist"."support_level",
	"ticket_id" text,
	"handoff" jsonb,
	"low_confidence" integer,
	"user_message_count" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assist"."decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"understood" text NOT NULL,
	"intent" text NOT NULL,
	"entities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"missing" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"action" text NOT NULL,
	"action_chips" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"discarded" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"confidence" integer NOT NULL,
	"confidence_source" "assist"."confidence_source" NOT NULL,
	"rules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"cost_usd" double precision DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "decisions_messageId_unique" UNIQUE("message_id")
);
--> statement-breakpoint
CREATE TABLE "assist"."drafts" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" uuid NOT NULL,
	"kind" "assist"."draft_kind" NOT NULL,
	"target_ticket_id" text,
	"created_ticket_id" text,
	"payload" jsonb NOT NULL,
	"status" "assist"."draft_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assist"."messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "assist"."message_role" NOT NULL,
	"author_name" text,
	"content" text NOT NULL,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assist"."usage" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assist"."decisions" ADD CONSTRAINT "decisions_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "assist"."messages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assist"."drafts" ADD CONSTRAINT "drafts_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "assist"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assist"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "assist"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_employee_status_idx" ON "assist"."conversations" USING btree ("employee_id","status");--> statement-breakpoint
CREATE INDEX "conversations_status_last_idx" ON "assist"."conversations" USING btree ("status","last_message_at");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "assist"."messages" USING btree ("conversation_id","created_at");