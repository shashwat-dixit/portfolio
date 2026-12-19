package handler

import (
	"encoding/json"
	"encoding/xml"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"gitlab.com/shashwat-dixit/portfolio/backend/internal/config"
	"gitlab.com/shashwat-dixit/portfolio/backend/internal/model"
	"gitlab.com/shashwat-dixit/portfolio/backend/internal/service"
)

type FeedHandler struct {
	svc *service.PostService
	cfg *config.Config
}

func NewFeedHandler(svc *service.PostService, cfg *config.Config) *FeedHandler {
	return &FeedHandler{svc: svc, cfg: cfg}
}

// Feed channel text. The frontend's blog card uses the same words (web/src/data/config.ts, CONFIG.blog).
const (
	feedTitle       = "Shashwat Dixit: Notes from the backend"
	feedDescription = "What I shipped, what broke and what I would change."
	// Caddy serves this feed on the main domain at /rss.xml (Caddyfile).
	feedPath = "/rss.xml"
)

func (h *FeedHandler) RSS(w http.ResponseWriter, r *http.Request) {
	resp, err := h.svc.List(r.Context(), "", 1, 50, false)
	if err != nil {
		http.Error(w, "internal server error", http.StatusInternalServerError)
		return
	}

	feed := buildFeed(resp.Posts, h.cfg.SiteURL, time.Now())

	w.Header().Set("Content-Type", "application/rss+xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400")
	w.Write([]byte(xml.Header))
	enc := xml.NewEncoder(w)
	enc.Indent("", "  ")
	enc.Encode(feed)
}

// buildFeed turns published posts into an RSS 2.0 document. A post with no date has no <pubDate>.
func buildFeed(posts []model.PostSummary, siteURL string, now time.Time) rssRoot {
	siteURL = strings.TrimRight(siteURL, "/")
	feed := rssRoot{
		Version: "2.0",
		AtomNS:  "http://www.w3.org/2005/Atom",
		Channel: rssChannel{
			Title:       feedTitle,
			Link:        siteURL + "/blog",
			Description: feedDescription,
			Language:    "en-us",
			LastBuild:   now.UTC().Format(time.RFC1123Z),
			AtomLink: atomLink{
				Href: siteURL + feedPath,
				Rel:  "self",
				Type: "application/rss+xml",
			},
		},
	}

	for _, post := range posts {
		link := fmt.Sprintf("%s/blog/%s", siteURL, url.PathEscape(post.Slug))
		item := rssItem{
			Title:       post.Title,
			Link:        link,
			Description: post.Description,
			GUID:        link,
		}
		if post.PublishedAt != nil {
			item.PubDate = post.PublishedAt.UTC().Format(time.RFC1123Z)
		}
		feed.Channel.Items = append(feed.Channel.Items, item)
	}
	return feed
}

func Health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}

type rssRoot struct {
	XMLName xml.Name   `xml:"rss"`
	Version string     `xml:"version,attr"`
	AtomNS  string     `xml:"xmlns:atom,attr"`
	Channel rssChannel `xml:"channel"`
}

type rssChannel struct {
	Title       string   `xml:"title"`
	Link        string   `xml:"link"`
	Description string   `xml:"description"`
	Language    string   `xml:"language"`
	LastBuild   string   `xml:"lastBuildDate"`
	AtomLink    atomLink `xml:"atom:link"`
	Items       []rssItem
}

type atomLink struct {
	Href string `xml:"href,attr"`
	Rel  string `xml:"rel,attr"`
	Type string `xml:"type,attr"`
}

type rssItem struct {
	XMLName     xml.Name `xml:"item"`
	Title       string   `xml:"title"`
	Link        string   `xml:"link"`
	Description string   `xml:"description"`
	PubDate     string   `xml:"pubDate,omitempty"`
	GUID        string   `xml:"guid"`
}
