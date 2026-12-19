package handler

import (
	"encoding/xml"
	"strings"
	"testing"
	"time"

	"gitlab.com/shashwat-dixit/portfolio/backend/internal/model"
)

func TestBuildFeed(t *testing.T) {
	published := time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC)
	posts := []model.PostSummary{
		{Slug: "what-300-code-reviews-taught-me", Title: "Reviews", Description: "d", PublishedAt: &published},
		{Slug: "undated", Title: "No date"},
	}

	feed := buildFeed(posts, "https://shashwatdixit.com/", published)

	if got, want := feed.Channel.AtomLink.Href, "https://shashwatdixit.com/rss.xml"; got != want {
		t.Errorf("self link = %q, want %q", got, want)
	}
	if got := feed.Channel.Description; got != feedDescription {
		t.Errorf("description = %q, want %q", got, feedDescription)
	}
	if got, want := feed.Channel.Items[0].Link, "https://shashwatdixit.com/blog/what-300-code-reviews-taught-me"; got != want {
		t.Errorf("item link = %q, want %q", got, want)
	}
	if got, want := feed.Channel.Items[0].PubDate, "Mon, 05 Jan 2026 00:00:00 +0000"; got != want {
		t.Errorf("pubDate = %q, want %q", got, want)
	}

	out, err := xml.Marshal(feed)
	if err != nil {
		t.Fatal(err)
	}
	if n := strings.Count(string(out), "<pubDate>"); n != 1 {
		t.Errorf("got %d <pubDate> elements, want 1 (the undated post has none)", n)
	}
}
