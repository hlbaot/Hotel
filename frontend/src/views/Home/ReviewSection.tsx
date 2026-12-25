"use client";

import React, { useState } from "react";
import { Review } from "../../types";
import { MOCK_REVIEWS } from "../../data/mockData";
import { Button } from "../../components/Button/Button";
import styles from "../../scss/views/ReviewSection.module.scss";

const RATING_HINTS = [
  "",
  "Cần cải thiện",
  "Tạm ổn",
  "Khá tốt",
  "Rất hài lòng",
  "Tuyệt vời, cực kỳ ưng ý! ✨",
];

const AVAILABLE_TAGS = [
  "🌿 Phòng sạch đẹp",
  "⚡️ Điện nước chuẩn",
  "🔒 An ninh tốt",
  "💬 Hỗ trợ nhanh",
  "💰 Giá hợp lý",
  "🛵 Chỗ để xe rộng",
  "☀️ Ban công thoáng mát",
];

export const ReviewSection: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>(MOCK_REVIEWS);
  const [authorName, setAuthorName] = useState("");
  const [roomNumber, setRoomNumber] = useState("P.101");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "🌿 Phòng sạch đẹp",
    "⚡️ Điện nước chuẩn",
  ]);
  const [comment, setComment] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim()) {
      setErrorMessage("Vui lòng nhập họ và tên của bạn nhé!");
      return;
    }
    if (!comment.trim()) {
      setErrorMessage("Vui lòng viết đôi dòng cảm nhận hoặc góp ý nhé!");
      return;
    }

    setErrorMessage("");

    const newReview: Review = {
      id: `rev-${Date.now()}`,
      authorName: authorName.trim(),
      roomNumber,
      rating,
      tags: selectedTags,
      comment: comment.trim(),
      date: "Hôm nay",
      avatarColor: "#2F8F83",
      verified: true,
    };

    setReviews([newReview, ...reviews]);
    setIsSubmitted(true);
    setAuthorName("");
    setComment("");
    setSelectedTags(["🌿 Phòng sạch đẹp"]);

    setTimeout(() => {
      setIsSubmitted(false);
    }, 6000);
  };

  return (
    <section id="reviews" className={styles.reviewSection}>
      <div className="container">
        {/* Section Header */}
        <div className={styles.sectionHeader}>
          <div className={styles.sectionBadge}>
            <span>⭐ Trải Nghiệm Khách Thuê</span>
          </div>
          <h2 className={styles.sectionTitle}>Đánh Giá & Góp Ý Chân Thành</h2>
          <p className={styles.sectionDesc}>
            Ý kiến của bạn là động lực để Trọ Ơi không ngừng nâng cao chất lượng dịch vụ,
            xây dựng không gian sống văn minh, tiện nghi và ấm áp.
          </p>
        </div>

        {/* Tổng quan điểm đánh giá */}
        <div className={styles.summaryCard}>
          <div className={styles.scoreBlock}>
            <div className={styles.scoreBig}>4.9</div>
            <div className={styles.starsRow}>
              {"★★★★★".split("").map((star, idx) => (
                <span key={idx}>{star}</span>
              ))}
            </div>
            <div className={styles.scoreSub}>Dựa trên 120+ lượt đánh giá thực tế</div>
          </div>

          <div className={styles.traitsGrid}>
            <div className={styles.traitItem}>
              <span>🌿 Phòng sạch sẽ & tiện nghi</span>
              <span className={styles.traitScore}>99%</span>
            </div>
            <div className={styles.traitItem}>
              <span>🔒 Khóa vân tay & an ninh</span>
              <span className={styles.traitScore}>100%</span>
            </div>
            <div className={styles.traitItem}>
              <span>⚡️ Điện nước chuẩn xác, minh bạch</span>
              <span className={styles.traitScore}>100%</span>
            </div>
            <div className={styles.traitItem}>
              <span>💬 Hỗ trợ sự cố trong ngày</span>
              <span className={styles.traitScore}>98%</span>
            </div>
          </div>
        </div>

        {/* 2 Cột: Danh sách nhận xét + Form Feedback */}
        <div className={styles.mainGrid}>
          {/* Cột Trái: Danh sách nhận xét */}
          <div className={styles.reviewsCol}>
            <div className={styles.reviewsColHeader}>
              <h3 className={styles.reviewsCount}>
                Nhận xét gần đây ({reviews.length})
              </h3>
            </div>

            {reviews.map((rev) => (
              <div key={rev.id} className={styles.reviewCard}>
                <div className={styles.reviewHeader}>
                  <div className={styles.authorMeta}>
                    <div
                      className={styles.avatar}
                      style={{ backgroundColor: rev.avatarColor || "#2F8F83" }}
                    >
                      {rev.authorName.charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.authorInfo}>
                      <div className={styles.nameRow}>
                        <span className={styles.authorName}>{rev.authorName}</span>
                        {rev.verified && (
                          <span className={styles.verifiedTag}>
                            ✓ Đã xác minh
                          </span>
                        )}
                      </div>
                      <span className={styles.roomDate}>
                        Khách thuê {rev.roomNumber} &bull; {rev.date}
                      </span>
                    </div>
                  </div>

                  <div className={styles.ratingStars}>
                    {"★"
                      .repeat(rev.rating)
                      .padEnd(5, "☆")
                      .split("")
                      .map((s, i) => (
                        <span key={i}>{s}</span>
                      ))}
                  </div>
                </div>

                {rev.tags && rev.tags.length > 0 && (
                  <div className={styles.tagsRow}>
                    {rev.tags.map((tag, i) => (
                      <span key={i} className={styles.reviewTag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <p className={styles.comment}>&ldquo;{rev.comment}&rdquo;</p>
              </div>
            ))}
          </div>

          {/* Cột Phải: Form gửi Feedback */}
          <div className={styles.formCard}>
            <div className={styles.formHeader}>
              <h3 className={styles.formTitle}>
                <span>Gửi Đánh Giá Của Bạn</span>
                <span>💌</span>
              </h3>
              <p className={styles.formSubtitle}>
                Bạn đang hoặc từng ở tại Trọ Ơi? Hãy chia sẻ vài lời nhận xét để cùng xây dựng cộng đồng nhé!
              </p>
            </div>

            {isSubmitted && (
              <div className={styles.submitSuccess}>
                <span>🎉 Cảm ơn bạn! Đánh giá đã được đăng thành công lên trang chủ.</span>
              </div>
            )}

            {errorMessage && (
              <div style={{ color: "#DE6456", fontSize: "12px", marginBottom: "12px", fontWeight: "600" }}>
                ⚠️ {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Họ tên */}
              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>
                  Họ và tên của bạn *
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Nguyễn Văn Nam"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className={styles.formSelect}
                  required
                />
              </div>

              {/* Chọn phòng */}
              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>
                  Phòng bạn đã/đang ở *
                </label>
                <select
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className={styles.formSelect}
                >
                  <option value="P.101">Phòng P.101 (Tầng 1 - Ban công đón nắng)</option>
                  <option value="P.102">Phòng P.102 (Tầng 1 - Cửa sổ trời yên tĩnh)</option>
                  <option value="P.201">Phòng P.201 (Tầng 2 - Studio góc 2 mặt thoáng)</option>
                  <option value="P.202">Phòng P.202 (Tầng 2 - Ban công hoa giấy)</option>
                  <option value="P.301">Phòng P.301 (Tầng 3 - Căn hộ sân vườn riêng)</option>
                  <option value="P.302">Phòng P.302 (Tầng 3 - Phòng ấm cúng gác cao)</option>
                  <option value="Khách tham quan">Khách đến xem phòng trực tiếp</option>
                </select>
              </div>

              {/* Star Rating Picker */}
              <div className={styles.starRatingPicker}>
                <span className={styles.starPickerLabel}>
                  Mức độ hài lòng của bạn *
                </span>
                <div className={styles.starButtons}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`${styles.starBtn} ${
                        (hoverRating || rating) >= star ? styles.starBtnActive : ""
                      }`}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      aria-label={`${star} sao`}
                    >
                      ★
                    </button>
                  ))}
                  <span className={styles.starLabelHint}>
                    {RATING_HINTS[hoverRating || rating]}
                  </span>
                </div>
              </div>

              {/* Tag Pills */}
              <div className={styles.tagsPicker}>
                <span className={styles.tagsPickerLabel}>
                  Bạn ấn tượng điểm nào nhất? (Chọn nhiều)
                </span>
                <div className={styles.tagPills}>
                  {AVAILABLE_TAGS.map((tag) => {
                    const isSelected = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`${styles.tagPillBtn} ${
                          isSelected ? styles.tagPillBtnSelected : ""
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Textarea */}
              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>
                  Chia sẻ chi tiết nhận xét & góp ý *
                </label>
                <textarea
                  rows={3}
                  placeholder="Chia sẻ về không khí sinh hoạt, chủ trọ, tốc độ hỗ trợ hoặc điều bạn muốn cải thiện..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className={styles.textarea}
                  required
                />
              </div>

              <Button type="submit" variant="primary" fullWidth size="md">
                Gửi Đánh Giá Ngay ✨
              </Button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
