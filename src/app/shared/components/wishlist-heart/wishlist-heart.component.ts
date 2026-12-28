import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { WishlistService } from '../../../module/admin_module/service/wishlistService/wishlist.service';

@Component({
  selector: 'app-wishlist-heart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './wishlist-heart.component.html',
  styleUrl: './wishlist-heart.component.scss'
})
export class WishlistHeartComponent implements OnInit, OnDestroy {
  @Input() product: any;
  @Input() wishlisted: boolean | null = null;
  @Input() bounceWhenSaved = true;

  private popularityTick = 0;
  private popularitySub?: Subscription;

  constructor(private wishlistService: WishlistService) {}

  ngOnInit(): void {
    this.popularitySub = this.wishlistService.popularityUpdated$.subscribe((tick) => {
      this.popularityTick = tick;
    });
    if (!this.wishlistService.hasPopularityLoaded()) {
      this.wishlistService.refreshWishlistPopularity();
    }
  }

  ngOnDestroy(): void {
    this.popularitySub?.unsubscribe();
  }

  get isWishlisted(): boolean {
    return this.wishlisted === null ? !!this.product?.isWishlisted : !!this.wishlisted;
  }

  get wishlistCount(): number {
    void this.popularityTick;
    return this.wishlistService.getProductWishlistCount(this.product) || Number(this.product?.wishlistCount) || 0;
  }

  get isTrending(): boolean {
    return this.wishlistCount >= this.wishlistService.getWishlistThreshold();
  }

  get tooltip(): string {
    if (this.isTrending) {
      return this.isWishlisted
        ? `Trending · saved by ${this.wishlistCount} shoppers`
        : `Trending · ${this.wishlistCount} shoppers saved this`;
    }
    return this.isWishlisted ? 'Saved to wishlist' : 'Add to wishlist';
  }
}
