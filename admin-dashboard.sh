#!/bin/bash

# Admin Dashboard for Subject Rating App
# Displays comprehensive database statistics with colors

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
GRAY='\033[0;90m'
BOLD='\033[1m'
DIM='\033[2m'
RESET='\033[0m'

# Background colors
BG_RED='\033[41m'
BG_GREEN='\033[42m'
BG_YELLOW='\033[43m'
BG_BLUE='\033[44m'
BG_MAGENTA='\033[45m'
BG_CYAN='\033[46m'

# Box drawing characters
BOX_TL="╔"
BOX_TR="╗"
BOX_BL="╚"
BOX_BR="╝"
BOX_H="═"
BOX_V="║"
BOX_VR="╠"
BOX_VL="╣"
BOX_HT="╦"
BOX_HB="╩"
BOX_CROSS="╬"

# Redis connection
REDIS_URL="${REDIS_URL:-redis://localhost:6379}"
REDIS_CLI="redis-cli"

# Check if redis-cli is available
if ! command -v $REDIS_CLI &> /dev/null; then
    echo -e "${RED}Error: redis-cli not found. Please install Redis.${RESET}"
    exit 1
fi

# Check Redis connection
if ! $REDIS_CLI ping &> /dev/null; then
    echo -e "${RED}Error: Cannot connect to Redis at $REDIS_URL${RESET}"
    echo -e "${YELLOW}Make sure Redis is running: ${CYAN}redis-server${RESET}"
    exit 1
fi

# Helper functions
print_header() {
    local text="$1"
    local width=80
    local padding=$(( (width - ${#text} - 2) / 2 ))

    echo -e "\n${CYAN}${BOX_TL}$(printf "${BOX_H}%.0s" {1..78})${BOX_TR}${RESET}"
    printf "${CYAN}${BOX_V}${RESET}${BOLD}${WHITE}%*s%s%*s${RESET}${CYAN}${BOX_V}${RESET}\n" \
        $padding "" "$text" $((width - ${#text} - padding - 2)) ""
    echo -e "${CYAN}${BOX_BL}$(printf "${BOX_H}%.0s" {1..78})${BOX_BR}${RESET}\n"
}

print_section() {
    local text="$1"
    echo -e "\n${BOLD}${MAGENTA}▓▓▓ ${text}${RESET}"
    echo -e "${GRAY}$(printf '─%.0s' {1..80})${RESET}"
}

print_metric() {
    local label="$1"
    local value="$2"
    local color="${3:-$WHITE}"
    printf "${DIM}%30s${RESET} ${BOLD}${color}%s${RESET}\n" "$label:" "$value"
}

print_bar() {
    local label="$1"
    local value="$2"
    local max="$3"
    local width=40
    local filled=$(( value * width / max ))

    [ $filled -gt $width ] && filled=$width
    [ $filled -lt 0 ] && filled=0

    local bar=""
    for ((i=0; i<filled; i++)); do
        bar+="█"
    done
    for ((i=filled; i<width; i++)); do
        bar+="░"
    done

    printf "${DIM}%-25s${RESET} ${GREEN}${bar}${RESET} ${BOLD}%s${RESET}\n" "$label" "$value"
}

format_time() {
    local timestamp=$1
    if [[ -z "$timestamp" ]] || [[ "$timestamp" == "null" ]]; then
        echo "Never"
    else
        date -r $((timestamp / 1000)) "+%Y-%m-%d %H:%M:%S" 2>/dev/null || echo "Invalid"
    fi
}

time_ago() {
    local timestamp=$1
    if [[ -z "$timestamp" ]] || [[ "$timestamp" == "null" ]]; then
        echo "Never"
        return
    fi

    local now=$(date +%s)
    local then=$((timestamp / 1000))
    local diff=$((now - then))

    if [ $diff -lt 60 ]; then
        echo "${diff}s ago"
    elif [ $diff -lt 3600 ]; then
        echo "$((diff / 60))m ago"
    elif [ $diff -lt 86400 ]; then
        echo "$((diff / 3600))h ago"
    else
        echo "$((diff / 86400))d ago"
    fi
}

# Main dashboard
clear
echo -e "${BOLD}${CYAN}"
cat << "EOF"
   _____ __  ______  _____________ ______   ___    ____  __  _______  ____  ___    ____  ____
  / ___// / / / __ )/ / ____/ ___//_  __/  /   |  / __ \/  |/  /  _/ / __ \/ _ \  / __ \/ __ )
  \__ \/ / / / __  / / __/ / /__    / /    / /| | / / / / /|_/ // /  / / / / __ \ / /_/ / __  |
 ___/ / /_/ / /_/ / / /___/ /___   / /    / ___ |/ /_/ / /  / // /  / /_/ / /_/ // _, _/ /_/ /
/____/\____/_____/_/_____/\____/  /_/    /_/  |_/_____/_/  /_/___/ /_____/_____//_/ |_/_____/
EOF
echo -e "${RESET}"

echo -e "${GRAY}Generated: $(date '+%Y-%m-%d %H:%M:%S')${RESET}"
echo -e "${GRAY}Redis: $REDIS_URL${RESET}"

# Fetch all subject keys
SUBJECT_KEYS=$($REDIS_CLI KEYS "subject:*:likes" 2>/dev/null | sed 's/:likes$//')
SUBJECT_COUNT=$(echo "$SUBJECT_KEYS" | grep -v '^$' | wc -l | tr -d ' ')

if [ "$SUBJECT_COUNT" -eq 0 ]; then
    echo -e "\n${YELLOW}No data found in database.${RESET}"
    exit 0
fi

# Calculate overall statistics
print_header "OVERALL STATISTICS"

TOTAL_LIKES=0
TOTAL_DISLIKES=0
TOTAL_COMMENTS=0
TOTAL_VISIBLE_COMMENTS=0
TOTAL_REPORTS=0

for subject_key in $SUBJECT_KEYS; do
    subject_id=${subject_key#subject:}

    likes=$($REDIS_CLI GET "$subject_key:likes" 2>/dev/null || echo "0")
    dislikes=$($REDIS_CLI GET "$subject_key:dislikes" 2>/dev/null || echo "0")
    comments=$($REDIS_CLI GET "$subject_key:comments" 2>/dev/null)
    visible=$($REDIS_CLI GET "$subject_key:visibleCommentCount" 2>/dev/null || echo "0")

    [ -z "$likes" ] && likes=0
    [ -z "$dislikes" ] && dislikes=0
    [ -z "$visible" ] && visible=0

    TOTAL_LIKES=$((TOTAL_LIKES + likes))
    TOTAL_DISLIKES=$((TOTAL_DISLIKES + dislikes))
    TOTAL_VISIBLE_COMMENTS=$((TOTAL_VISIBLE_COMMENTS + visible))

    if [ ! -z "$comments" ] && [ "$comments" != "null" ]; then
        comment_count=$(echo "$comments" | jq '. | length' 2>/dev/null || echo "0")
        TOTAL_COMMENTS=$((TOTAL_COMMENTS + comment_count))
    fi
done

TOTAL_VOTES=$((TOTAL_LIKES + TOTAL_DISLIKES))
AVG_LIKES_PER_SUBJECT=$((TOTAL_LIKES / SUBJECT_COUNT))
AVG_DISLIKES_PER_SUBJECT=$((TOTAL_DISLIKES / SUBJECT_COUNT))
AVG_COMMENTS_PER_SUBJECT=$((TOTAL_COMMENTS / SUBJECT_COUNT))

if [ $TOTAL_VOTES -gt 0 ]; then
    LIKE_PERCENTAGE=$((TOTAL_LIKES * 100 / TOTAL_VOTES))
    DISLIKE_PERCENTAGE=$((100 - LIKE_PERCENTAGE))
else
    LIKE_PERCENTAGE=0
    DISLIKE_PERCENTAGE=0
fi

print_metric "Total Subjects" "$SUBJECT_COUNT" "$CYAN"
print_metric "Total Votes" "$TOTAL_VOTES" "$WHITE"
print_metric "Total Likes" "$TOTAL_LIKES 👍" "$GREEN"
print_metric "Total Dislikes" "$TOTAL_DISLIKES 👎" "$RED"
print_metric "Like Rate" "${LIKE_PERCENTAGE}%" "$GREEN"
print_metric "Total Comments" "$TOTAL_COMMENTS" "$YELLOW"
print_metric "Visible Comments" "$TOTAL_VISIBLE_COMMENTS" "$YELLOW"
print_metric "Hidden Comments" "$((TOTAL_COMMENTS - TOTAL_VISIBLE_COMMENTS))" "$RED"
print_metric "Avg Likes/Subject" "$AVG_LIKES_PER_SUBJECT" "$CYAN"
print_metric "Avg Dislikes/Subject" "$AVG_DISLIKES_PER_SUBJECT" "$CYAN"
print_metric "Avg Comments/Subject" "$AVG_COMMENTS_PER_SUBJECT" "$CYAN"

# Vote Distribution Bar
echo ""
print_section "VOTE SENTIMENT DISTRIBUTION"
print_bar "Likes (${LIKE_PERCENTAGE}%)" "$TOTAL_LIKES" "$TOTAL_VOTES"
print_bar "Dislikes (${DISLIKE_PERCENTAGE}%)" "$TOTAL_DISLIKES" "$TOTAL_VOTES"

# Top subjects by likes
print_section "TOP 10 MOST LIKED SUBJECTS"

declare -a subject_data
for subject_key in $SUBJECT_KEYS; do
    subject_id=${subject_key#subject:}
    likes=$($REDIS_CLI GET "$subject_key:likes" 2>/dev/null || echo "0")
    [ -z "$likes" ] && likes=0
    subject_data+=("$likes|$subject_id")
done

IFS=$'\n' sorted=($(sort -t'|' -k1 -rn <<<"${subject_data[*]}"))
unset IFS

max_likes=$(echo "${sorted[0]}" | cut -d'|' -f1)
[ -z "$max_likes" ] || [ "$max_likes" -eq 0 ] && max_likes=1

echo ""
count=0
for item in "${sorted[@]}"; do
    likes=$(echo "$item" | cut -d'|' -f1)
    subject_id=$(echo "$item" | cut -d'|' -f2)

    print_bar "$subject_id" "$likes" "$max_likes"

    count=$((count + 1))
    [ $count -ge 10 ] && break
done

# Top subjects by dislikes
print_section "TOP 10 MOST DISLIKED SUBJECTS"

declare -a dislike_data
for subject_key in $SUBJECT_KEYS; do
    subject_id=${subject_key#subject:}
    dislikes=$($REDIS_CLI GET "$subject_key:dislikes" 2>/dev/null || echo "0")
    [ -z "$dislikes" ] && dislikes=0
    dislike_data+=("$dislikes|$subject_id")
done

IFS=$'\n' sorted_dislikes=($(sort -t'|' -k1 -rn <<<"${dislike_data[*]}"))
unset IFS

max_dislikes=$(echo "${sorted_dislikes[0]}" | cut -d'|' -f1)
[ -z "$max_dislikes" ] || [ "$max_dislikes" -eq 0 ] && max_dislikes=1

echo ""
count=0
for item in "${sorted_dislikes[@]}"; do
    dislikes=$(echo "$item" | cut -d'|' -f1)
    subject_id=$(echo "$item" | cut -d'|' -f2)

    printf "${DIM}%-25s${RESET} ${RED}" "$subject_id"
    bar_length=$((dislikes * 40 / max_dislikes))
    [ $bar_length -gt 40 ] && bar_length=40
    printf '█%.0s' $(seq 1 $bar_length)
    printf '░%.0s' $(seq $((bar_length + 1)) 40)
    printf "${RESET} ${BOLD}%s${RESET}\n" "$dislikes"

    count=$((count + 1))
    [ $count -ge 10 ] && break
done

# Most commented subjects
print_section "TOP 10 MOST COMMENTED SUBJECTS"

declare -a comment_data
for subject_key in $SUBJECT_KEYS; do
    subject_id=${subject_key#subject:}
    comments=$($REDIS_CLI GET "$subject_key:comments" 2>/dev/null)

    if [ ! -z "$comments" ] && [ "$comments" != "null" ]; then
        comment_count=$(echo "$comments" | jq '. | length' 2>/dev/null || echo "0")
    else
        comment_count=0
    fi

    [ $comment_count -gt 0 ] && comment_data+=("$comment_count|$subject_id")
done

if [ ${#comment_data[@]} -gt 0 ]; then
    IFS=$'\n' sorted_comments=($(sort -t'|' -k1 -rn <<<"${comment_data[*]}"))
    unset IFS

    max_comments=$(echo "${sorted_comments[0]}" | cut -d'|' -f1)
    [ -z "$max_comments" ] || [ "$max_comments" -eq 0 ] && max_comments=1

    echo ""
    count=0
    for item in "${sorted_comments[@]}"; do
        comment_count=$(echo "$item" | cut -d'|' -f1)
        subject_id=$(echo "$item" | cut -d'|' -f2)

        printf "${DIM}%-25s${RESET} ${YELLOW}" "$subject_id"
        bar_length=$((comment_count * 40 / max_comments))
        [ $bar_length -gt 40 ] && bar_length=40
        printf '█%.0s' $(seq 1 $bar_length)
        printf '░%.0s' $(seq $((bar_length + 1)) 40)
        printf "${RESET} ${BOLD}%s${RESET}\n" "$comment_count"

        count=$((count + 1))
        [ $count -ge 10 ] && break
    done
else
    echo -e "${GRAY}No comments yet.${RESET}"
fi

# Recent comments
print_section "RECENT COMMENTS (Last 15)"

declare -a all_comments
for subject_key in $SUBJECT_KEYS; do
    subject_id=${subject_key#subject:}
    comments=$($REDIS_CLI GET "$subject_key:comments" 2>/dev/null)

    if [ ! -z "$comments" ] && [ "$comments" != "null" ]; then
        echo "$comments" | jq -r --arg sid "$subject_id" '.[] | "\(.timestamp)|\($sid)|\(.text)|\(.likes // 0)|\(.hidden // false)"' 2>/dev/null | while read line; do
            all_comments+=("$line")
        done
    fi
done

if [ ${#all_comments[@]} -gt 0 ]; then
    IFS=$'\n' sorted_recent=($(sort -t'|' -k1 -rn <<<"${all_comments[*]}" | head -15))
    unset IFS

    echo ""
    for item in "${sorted_recent[@]}"; do
        timestamp=$(echo "$item" | cut -d'|' -f1)
        subject_id=$(echo "$item" | cut -d'|' -f2)
        text=$(echo "$item" | cut -d'|' -f3)
        likes=$(echo "$item" | cut -d'|' -f4)
        hidden=$(echo "$item" | cut -d'|' -f5)

        time_str=$(time_ago "$timestamp")
        date_str=$(format_time "$timestamp")

        # Truncate text if too long
        if [ ${#text} -gt 60 ]; then
            text="${text:0:57}..."
        fi

        if [ "$hidden" == "true" ]; then
            echo -e "${GRAY}[HIDDEN]${RESET} ${DIM}$subject_id${RESET} ${RED}$time_str${RESET}"
        else
            echo -e "${CYAN}$subject_id${RESET} ${GRAY}$time_str${RESET} ${DIM}(❤️  $likes)${RESET}"
        fi
        echo -e "  ${WHITE}\"$text\"${RESET}"
        echo -e "  ${GRAY}$date_str${RESET}"
        echo ""
    done
else
    echo -e "${GRAY}No comments yet.${RESET}"
fi

# Comment reports statistics
print_section "COMMENT MODERATION STATS"

COMMENT_KEYS=$($REDIS_CLI KEYS "comment:*:reports" 2>/dev/null)
REPORTED_COMMENTS=$(echo "$COMMENT_KEYS" | grep -v '^$' | wc -l | tr -d ' ')

TOTAL_REPORTS=0
for comment_key in $COMMENT_KEYS; do
    reports=$($REDIS_CLI GET "$comment_key" 2>/dev/null || echo "0")
    [ -z "$reports" ] && reports=0
    TOTAL_REPORTS=$((TOTAL_REPORTS + reports))
done

echo ""
print_metric "Comments with Reports" "$REPORTED_COMMENTS" "$YELLOW"
print_metric "Total Reports Filed" "$TOTAL_REPORTS" "$RED"
if [ $REPORTED_COMMENTS -gt 0 ]; then
    print_metric "Avg Reports/Comment" "$((TOTAL_REPORTS / REPORTED_COMMENTS))" "$YELLOW"
fi

# IP and Fingerprint statistics
print_section "USER TRACKING STATISTICS"

IP_KEYS=$($REDIS_CLI KEYS "ip-vote:*" 2>/dev/null)
UNIQUE_IPS=$(echo "$IP_KEYS" | sed 's/ip-vote://g' | cut -d':' -f1 | sort -u | grep -v '^$' | wc -l | tr -d ' ')

FP_KEYS=$($REDIS_CLI KEYS "fp-vote:*" 2>/dev/null)
UNIQUE_FPS=$(echo "$FP_KEYS" | sed 's/fp-vote://g' | cut -d':' -f1 | sort -u | grep -v '^$' | wc -l | tr -d ' ')

BLOCKED_IPS=$($REDIS_CLI KEYS "blocked-ip:*" 2>/dev/null | wc -l | tr -d ' ')
BLOCKED_FPS=$($REDIS_CLI KEYS "blocked-fp:*" 2>/dev/null | wc -l | tr -d ' ')

echo ""
print_metric "Unique IP Addresses" "$UNIQUE_IPS" "$CYAN"
print_metric "Unique Fingerprints" "$UNIQUE_FPS" "$CYAN"
print_metric "Blocked IPs" "$BLOCKED_IPS" "$RED"
print_metric "Blocked Fingerprints" "$BLOCKED_FPS" "$RED"

# Activity timeline (last 7 days)
print_section "COMMENT ACTIVITY (Last 7 Days)"

declare -a daily_counts
for i in {6..0}; do
    daily_counts[$i]=0
done

NOW=$(date +%s)
for subject_key in $SUBJECT_KEYS; do
    comments=$($REDIS_CLI GET "$subject_key:comments" 2>/dev/null)

    if [ ! -z "$comments" ] && [ "$comments" != "null" ]; then
        echo "$comments" | jq -r '.[].timestamp' 2>/dev/null | while read timestamp; do
            if [ ! -z "$timestamp" ] && [ "$timestamp" != "null" ]; then
                comment_time=$((timestamp / 1000))
                days_ago=$(( (NOW - comment_time) / 86400 ))

                if [ $days_ago -ge 0 ] && [ $days_ago -lt 7 ]; then
                    idx=$((6 - days_ago))
                    daily_counts[$idx]=$((${daily_counts[$idx]} + 1))
                fi
            fi
        done
    fi
done

# Find max for scaling
max_daily=0
for count in "${daily_counts[@]}"; do
    [ $count -gt $max_daily ] && max_daily=$count
done
[ $max_daily -eq 0 ] && max_daily=1

echo ""
for i in {6..0}; do
    days_ago=$((6 - i))
    if [ $days_ago -eq 0 ]; then
        label="Today"
    elif [ $days_ago -eq 1 ]; then
        label="Yesterday"
    else
        label="${days_ago} days ago"
    fi

    date_str=$(date -v-${days_ago}d "+%Y-%m-%d" 2>/dev/null || date -d "${days_ago} days ago" "+%Y-%m-%d" 2>/dev/null)

    printf "${DIM}%-12s${RESET} ${GRAY}%s${RESET} ${CYAN}" "$label" "$date_str"
    bar_len=$((${daily_counts[$i]} * 40 / max_daily))
    [ $bar_len -gt 40 ] && bar_len=40
    printf '▓%.0s' $(seq 1 $bar_len)
    printf '░%.0s' $(seq $((bar_len + 1)) 40)
    printf "${RESET} ${BOLD}%s${RESET}\n" "${daily_counts[$i]}"
done

# Footer
print_header "END OF REPORT"

echo -e "${GRAY}Tip: Run this script periodically to track your app's growth!${RESET}"
echo -e "${GRAY}For admin operations, use the admin API at /api/admin${RESET}\n"
