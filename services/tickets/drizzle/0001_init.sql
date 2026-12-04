CREATE TYPE "tickets"."affected" AS ENUM('me', 'team', 'company');--> statement-breakpoint
CREATE TYPE "tickets"."category" AS ENUM('Acesso', 'Rede e VPN', 'Hardware', 'Software', 'E-mail', 'Outros');--> statement-breakpoint
CREATE TYPE "tickets"."event_kind" AS ENUM('created', 'updated', 'comment', 'transferred', 'reopened', 'status');--> statement-breakpoint
CREATE TYPE "tickets"."support_level" AS ENUM('N1', 'N2');--> statement-breakpoint
CREATE TYPE "tickets"."priority" AS ENUM('critical', 'high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "tickets"."role" AS ENUM('employee', 'analyst');--> statement-breakpoint
CREATE TYPE "tickets"."ticket_status" AS ENUM('open', 'waiting_analyst', 'in_progress', 'approved', 'resolved', 'closed');--> statement-breakpoint
CREATE TYPE "tickets"."ticket_type" AS ENUM('INC', 'REQ');--> statement-breakpoint
CREATE TABLE "tickets"."employees" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"department" text NOT NULL,
	"role" "tickets"."role" DEFAULT 'employee' NOT NULL,
	"device_os" text,
	CONSTRAINT "employees_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "tickets"."kb_articles" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"tags" text DEFAULT '' NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('portuguese', tickets.immutable_unaccent(title || ' ' || tags)), 'A') || setweight(to_tsvector('portuguese', tickets.immutable_unaccent(body)), 'B')) STORED
);
--> statement-breakpoint
CREATE TABLE "tickets"."ticket_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticket_id" text NOT NULL,
	"kind" "tickets"."event_kind" NOT NULL,
	"body" text NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tickets"."tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"type" "tickets"."ticket_type" NOT NULL,
	"category" "tickets"."category" NOT NULL,
	"priority" "tickets"."priority" NOT NULL,
	"status" "tickets"."ticket_status" DEFAULT 'open' NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"affected" "tickets"."affected" NOT NULL,
	"requester_id" text NOT NULL,
	"support_level" "tickets"."support_level",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "tickets"."ticket_events" ADD CONSTRAINT "ticket_events_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "tickets"."tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets"."tickets" ADD CONSTRAINT "tickets_requester_id_employees_id_fk" FOREIGN KEY ("requester_id") REFERENCES "tickets"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kb_articles_search_idx" ON "tickets"."kb_articles" USING gin ("search");--> statement-breakpoint
CREATE INDEX "ticket_events_ticket_idx" ON "tickets"."ticket_events" USING btree ("ticket_id");--> statement-breakpoint
CREATE INDEX "tickets_requester_status_idx" ON "tickets"."tickets" USING btree ("requester_id","status");