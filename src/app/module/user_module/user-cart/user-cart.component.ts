import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { Select } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { CartService } from '../../admin_module/service/cartService/cart.service';
import { apiResponse } from '../../../shared/interface/response';
import { CartItem } from '../../../shared/interface/cart.model';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { AdminProductService } from '../../admin_module/service/productService/admin-product.service';
import { EncryptionService } from '../../../shared/service/encryption.service';
import { DeliveryaddressComponent } from '../deliveryaddress/deliveryaddress.component';
import { PaymentComponent } from '../payment/payment.component';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

@Component({
  selector: 'app-user-cart',
  imports: [
    CommonModule,
    ButtonModule,
    FormsModule,
    Select,
    ReactiveFormsModule,
    CheckboxModule,
    DialogModule,
    RadioButtonModule,
    CardModule,
    DividerModule,
    DeliveryaddressComponent,
    PaymentComponent,
    ConfirmDialogModule
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './user-cart.component.html',
  styleUrl: './user-cart.component.scss'
})
export class UserCartComponent {
  selectedCity: any | undefined = '';
  deliveryCharge: any;// = 5.99;
  cart: any = [];
  totalSelectedPrductCost: any = {};
  indicators: any[] = [
    {
      icon: 'shield',
      label: 'Secure Payments',
      description: '100% secure transactions',
    },
    {
      icon: 'refresh',
      label: 'Easy Returns',
      description: '30-day return policy',
    },
    {
      icon: 'truck',
      label: 'Fast Delivery',
      description: 'Free shipping over $50',
    },
  ];
  quantity: any[][] = [];
  allCartList: CartItem[] = [];
  cartFormArray!: FormArray;
  cartLength!: number;
  selectedSize: string = '';
  selectedItems: Set<string> = new Set(); // Track selected cart items by their unique ID
  selectAll: boolean = false;

  // Checkout modal properties
  checkoutDialogVisible: boolean = false;
  selectedAddress: any = null;
  checkoutStep: 'address' | 'payment' = 'address';
  estimatedDelivery: any;

  constructor(
    private cartService: CartService,
    private toast: ToastrService,
    private fb: FormBuilder,
    private router: Router,
    private productService: AdminProductService,
    private encryptionService: EncryptionService,
    private confirmationService: ConfirmationService
  ) {

    const today = new Date();
    const estimated = new Date(today.setDate(today.getDate() + 7));
    const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' };
    this.estimatedDelivery = estimated.toLocaleDateString('en-GB', options);

  }
  ngOnInit() {
    this.cartFormArray = this.fb.array([]);
    this.getCartList();
  }
  trackByCartItem(index: number, item: any): string {
    // Combine both productId and size to make a unique key
    return `${item.productId?._id || item._id}_${item.selectedSize || 'NA'}`;
  }


  getCartList() {
    const roleString = localStorage.getItem('role');
    const parse = roleString ? JSON.parse(roleString) : null;
    const userId = parse?.id || parse?._id;

    if (userId) {
      // Logged-in user: Get from API with userId filter
      this.cartService.getCartList(userId).subscribe(
        (res: apiResponse) => {
          if (res?.code === 200 && res?.success === true) {
            this.allCartList = res?.result || [];

            // total items count
            this.cartLength = (res.result || [])
              .map((item: any) => item?.quantity || 0)
              .reduce((acc: number, cur: number) => acc + cur, 0);
            this.cartService.getLengthOfCart(this.cartLength);

            // form array setup
            this.cartFormArray.clear(); // clear before reassigning
            this.selectedItems.clear(); // Clear previous selections
            this.allCartList.forEach((item, i) => {
              const sizeObj = item.productId.sizeStock.find(
                (s: any) => s.size === item.selectedSize
              );

              this.quantity[i] = this.generateQuantityArray(sizeObj?.stock || 10);
              const selectedQuantityObj = { value: item.quantity || 1 };

              const group = this.fb.group({
                size: [sizeObj],
                quantity: [selectedQuantityObj],
              });
              this.cartFormArray.push(group);

              // Select all items by default
              const itemId = this.getItemId(item);
              this.selectedItems.add(itemId);
            });
            this.selectAll = true; // All items selected by default
            // ✅ calculate totals after building the cart
            this.calculateTotal();
          } else {
            this.allCartList = [];
            this.cartLength = 0;
            this.cartService.getLengthOfCart(0);
          }
        },
        (error) => {
          console.error('Error fetching cart:', error);
          this.toast.error(error.error?.message || 'Failed to load cart');
          this.allCartList = [];
          this.cartLength = 0;
          this.cartService.getLengthOfCart(0);
        }
      );
    }
    else {
      // Guest user: Get from localStorage
      const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');

      this.allCartList = guestCart;

      this.cartLength = guestCart
        .map((item: any) => item?.quantity)
        .reduce((acc: any, cur: any) => acc + cur, 0);
      this.cartService.getLengthOfCart(this.cartLength);

      // form array setup
      this.cartFormArray.clear(); // clear before reassigning
      this.selectedItems.clear(); // Clear previous selections
      this.allCartList.forEach((item, i) => {
        const sizeObj = item.productId.sizeStock.find(
          (s: any) => s.size === item.selectedSize
        );

        this.quantity[i] = this.generateQuantityArray(sizeObj?.stock || 10);
        const selectedQuantityObj = { value: item.quantity || 1 };

        const group = this.fb.group({
          size: [sizeObj],
          quantity: [selectedQuantityObj],
        });
        this.cartFormArray.push(group);

        // Select all items by default
        const itemId = this.getItemId(item);
        this.selectedItems.add(itemId);
      });
      this.selectAll = true; // All items selected by default
      // ✅ calculate totals after building the cart
      this.calculateTotal();
    }
  }

  calculateTotal() {
    let subtotal = 0;

    // Only calculate for selected items
    this.allCartList.forEach((item) => {
      const itemId = this.getItemId(item);
      if (this.selectedItems.has(itemId)) {
        const price = item.productId?.price || 0;
        const quantity = item.quantity || 1;
        subtotal += price * quantity;
      }
    });

    this.calculateDeliveryCharge();

    this.totalSelectedPrductCost = {
      subtotal: subtotal,
      totalCost: subtotal + this.deliveryCharge,
    };


  }

  // Get unique ID for cart item (combination of product ID and size)
  getItemId(item: any): string {
    return `${item._id || item.productId?._id}_${item.selectedSize || 'default'}`;
  }

  // Handle checkbox change for individual item
  onItemSelect(item: any, checked: boolean) {
    const itemId = this.getItemId(item);
    if (checked) {
      this.selectedItems.add(itemId);
    } else {
      this.selectedItems.delete(itemId);
    }
    this.updateSelectAllState();
    this.calculateTotal();
  }

  // Check if item is selected
  isItemSelected(item: any): boolean {
    const itemId = this.getItemId(item);
    return this.selectedItems.has(itemId);
  }

  // Handle select all checkbox
  onSelectAll(checked: boolean) {
    this.selectAll = checked;
    this.selectedItems.clear();
    if (checked) {
      this.allCartList.forEach((item) => {
        const itemId = this.getItemId(item);
        this.selectedItems.add(itemId);
      });
    }
    this.calculateTotal();
  }

  // Update select all state based on current selections
  updateSelectAllState() {
    if (this.allCartList.length === 0) {
      this.selectAll = false;
      return;
    }
    this.selectAll = this.allCartList.every((item) => {
      const itemId = this.getItemId(item);
      return this.selectedItems.has(itemId);
    });
  }

  // Get selected cart items for checkout
  getSelectedCartItems(): CartItem[] {
    return this.allCartList.filter((item) => {
      const itemId = this.getItemId(item);
      return this.selectedItems.has(itemId);
    });
  }

  // Check if user is logged in
  isUserLoggedIn(): boolean {
    const userData = localStorage.getItem('role');
    if (userData) {
      const user = JSON.parse(userData);
      return !!(user && (user._id || user.id));
    }
    return false;
  }

  // Proceed to checkout with selected items
  proceedToCheckout() {
    const selectedItems = this.getSelectedCartItems();
    if (selectedItems.length === 0) {
      this.toast.warning('Please select at least one item to proceed to checkout');
      return;
    }

    // Check if user is logged in
    if (!this.isUserLoggedIn()) {
      this.confirmationService.confirm({
        message: 'Please login to proceed with checkout. Do you want to go to login page?',
        header: 'Login Required',
        icon: 'pi pi-exclamation-triangle',
        acceptButtonStyleClass: 'p-button-primary',
        acceptLabel: 'Go to Login',
        rejectLabel: 'Cancel',
        accept: () => {
          // Navigate to user profile page (which has login component)
          this.router.navigate(['/user/user-profile']);
        },
        reject: () => {
          // User cancelled, do nothing
        }
      });
      return;
    }

    // User is logged in, proceed with checkout
    this.checkoutDialogVisible = true;
    this.checkoutStep = 'address';
    this.selectedAddress = null;
  }

  // Close checkout dialog
  closeCheckoutDialog() {
    this.checkoutDialogVisible = false;
    this.checkoutStep = 'address';
    this.selectedAddress = null;
  }

  // Handle address selection from deliveryaddress component
  onAddressSelected(address: any) {
    this.selectedAddress = address;
  }

  // Proceed to payment after address selection
  proceedToPayment() {
    if (!this.selectedAddress) {
      this.toast.warning('Please select a delivery address');
      return;
    }
    this.checkoutStep = 'payment';
  }

  // Go back to address selection
  backToAddress() {
    this.checkoutStep = 'address';
  }

  // Handle payment success
  onPaymentSuccess(response: any) {
    this.closeCheckoutDialog();
    this.getCartList(); // Refresh cart
  }

  // Handle payment error
  onPaymentError(error: any) {
    // Error handling is done in payment component
  }
  onQuantityChange(event?: any, cartData?: any) {
    const nextQty = Number(event?.value?.value ?? cartData?.quantity) || 1;
    if (cartData) {
      cartData.quantity = nextQty;
    }
    this.updateCart(nextQty, cartData);
    // Recalculate total after quantity change
    this.calculateTotal();
  }

  /** Unit selling price (discount when present). */
  getUnitSellingPrice(item: any): number {
    const discount = item?.productId?.discountPrice;
    if (discount !== null && discount !== undefined && discount !== '') {
      return Number(discount) || 0;
    }
    return Number(item?.productId?.price) || 0;
  }

  getItemQuantity(index: number, item: any): number {
    const formQty = this.cartFormArray?.at(index)?.get('quantity')?.value;
    if (formQty && typeof formQty === 'object' && formQty.value != null) {
      return Number(formQty.value) || 1;
    }
    if (typeof formQty === 'number') {
      return formQty || 1;
    }
    return Number(item?.quantity) || 1;
  }

  /** Line total = unit selling price × quantity. */
  getLineSellingPrice(index: number, item: any): number {
    return this.getUnitSellingPrice(item) * this.getItemQuantity(index, item);
  }

  /** Line original price (for strikethrough) × quantity. */
  getLineOriginalPrice(index: number, item: any): number {
    return (Number(item?.productId?.price) || 0) * this.getItemQuantity(index, item);
  }
  updateCart(quantity: any, cartData: any) {
    let data = {
      userId: cartData?.userId._id,
      productId: cartData?.productId._id,
      quantity: quantity,
      selectedSize: this.selectedSize ? this.selectedSize : cartData?.selectedSize
    }

    this.cartService.updateCartItem(cartData?._id, data).subscribe((res: any) => {
      if (res.code === 200 && res.success === true) {
        this.toast.success(res.message);
        this.getCartList();
      }
      else {
        this.toast.error(res.message);
      }
    }, (error) => {
      this.toast.error(error.error.message);
    });
  }

  onSizeChange(event: any, i: number) {
    const selectedSize = event.value; // size object
    this.selectedSize = event?.value?.size
    const stock = selectedSize?.stock || 1;

    // regenerate quantity options for this specific item
    this.quantity[i] = this.generateQuantityArray(stock);

    // reset the quantity value to 1
    this.cartFormArray.at(i).get('quantity')?.setValue(1);

    // Recalculate total after size change
    this.calculateTotal();
  }
  //Generate quantity array value based on size stock
  generateQuantityArray(stock: number) {
    return Array.from({ length: stock }, (_, i) => ({ value: i + 1 }));
  }

  getFormGroup(index: number): FormGroup {
    return this.cartFormArray.at(index) as FormGroup;
  }

  deleteCart(data: any) {
    const user = JSON.parse(localStorage.getItem('role') || 'null');

    // Remove from selected items before deleting
    const itemId = this.getItemId(data);
    this.selectedItems.delete(itemId);

    // 🧾 CASE 1: User is logged in → Use API
    if (user && user.id) {
      const dele = { ids: data._id };
      this.cartService.deleteCartItem(dele).subscribe(
        (res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success('Cart Removed Successfully');
            this.getCartList(); // refresh from backend
          } else {
            this.toast.error(res.message);
          }
        },
        (error) => {
          this.toast.error(error.error.message);
        }
      );
    }
    // 🧾 CASE 2: Guest user → LocalStorage removal
    else {
      let localCart: any[] = JSON.parse(localStorage.getItem('guestCart') || '[]');

      // Remove based on productId + selectedSize to ensure uniqueness
      localCart = localCart.filter(
        (item) =>
          !(
            item._id === data._id &&
            item.selectedSize === data.selectedSize
          )
      );

      localStorage.setItem('guestCart', JSON.stringify(localCart));
      this.allCartList = localCart;
      this.updateSelectAllState();
      this.calculateTotal();
      this.toast.success('Cart Removed Successfully');
      this.getCartLength();
    }
  }

  // Cart Length for without login
  getCartLength() {
    const roleString = localStorage.getItem('role');
    const parse = roleString ? JSON.parse(roleString) : null;
    if (!parse && !parse?.id) {
      const guestCart = JSON.parse(localStorage.getItem('guestCart') || '[]');
      this.cartLength = guestCart;
      this.cartLength = guestCart.map((item: any) => item?.quantity).reduce((accumulator: any, currentValue: any) => accumulator + currentValue, 0)
      this.cartService.getLengthOfCart(this.cartLength)
    }
  }

  goToProductShoping() {
    this.router.navigate(['user/home'])
  }

  goToProduct(product: any) {
    // Encrypt product ID and pass it in URL
    const encryptedId = this.encryptionService.encrypt(product._id);
    this.router.navigate(['user/product-details', encryptedId]);
  }

  calculateDeliveryCharge() {
    let totalItems = 0;

    // Count only selected items for checkout
    this.allCartList.forEach((item) => {
      const itemId = this.getItemId(item);
      if (this.selectedItems.has(itemId)) {
        totalItems += item.quantity || 1;
      }
    });

    // 1 product = 100 INR
    this.deliveryCharge = totalItems * 100;
    console.log('this.deliveryCharge: ', this.deliveryCharge);
  }

}
